/** Audience policy shared by the map, search, list, prices and selection UI.
 * True inventory remains separate from the audience's display allocation.
 * Context plots are provided separately in data.contextPlots for the backdrop.
 */
export const PLATFORMS = Object.freeze({
  sales: Object.freeze({ id: 'sales', label: 'منصة مستشاري المبيعات', title: 'منصة مستشاري المبيعات', shortLabel: 'مستشارو المبيعات', description: 'كامل خيارات الأراضي والتقسيم والنماذج', university: null, consultant: true }),
  public: Object.freeze({ id: 'public', label: 'الموقع العام', title: 'الموقع العام', shortLabel: 'الموقع العام', description: 'رحلة متكاملة لاختيار قصرك', university: null, consultant: false }),
  petroleum: Object.freeze({ id: 'petroleum', label: 'أعضاء هيئة تدريس جامعة البترول', title: 'أعضاء هيئة تدريس جامعة البترول', shortLabel: 'جامعة البترول', description: 'رحلة أعضاء هيئة تدريس جامعة الملك فهد للبترول والمعادن', university: 'petroleum', consultant: false }),
  imam: Object.freeze({ id: 'imam', label: 'أعضاء هيئة تدريس جامعة الإمام عبدالرحمن بن فيصل', title: 'أعضاء هيئة تدريس جامعة الإمام عبدالرحمن بن فيصل', shortLabel: 'جامعة الإمام', description: 'رحلة أعضاء هيئة تدريس جامعة الإمام عبدالرحمن بن فيصل', university: 'imam', consultant: false })
});

export const STATUS_LABELS = Object.freeze({ available: 'متاح', reserved: 'محجوز', unavailable: 'غير متاح' });
export const MAP_MODES = Object.freeze([
  Object.freeze({ id: 'whole', label: 'كامل المخطط دون تقسيم' }),
  Object.freeze({ id: 'imam', label: 'تقسيم بلوك جامعة الإمام فقط' }),
  Object.freeze({ id: 'petroleum', label: 'تقسيم بلوك جامعة البترول فقط' }),
  Object.freeze({ id: 'both', label: 'تقسيم بلوكي الجامعتين' })
]);

const STATUS_VALUES = new Set(Object.keys(STATUS_LABELS));
const MODE_ALIASES = Object.freeze({
  whole: 'whole', all: 'whole', 'all-whole': 'whole', none: 'whole',
  imam: 'imam', 'imam-only': 'imam', petroleum: 'petroleum', 'petroleum-only': 'petroleum',
  both: 'both', 'both-split': 'both'
});

function normalizeStatus(value) {
  if (STATUS_VALUES.has(value)) return value;
  if (value === 'held' || value === 'pending-deposit') return 'reserved';
  return null;
}

function parentIdOf(id) {
  const match = String(id ?? '').trim().toUpperCase().match(/^(\d+)(?:[AB])?$/);
  return match ? Number(match[1]) : null;
}

/** Base inventory only; does not impose public/university display restrictions. */
export function baseAvailability(data, id) {
  const key = String(id ?? '').trim().toUpperCase();
  const record = (data.units || []).find(record => String(record.id) === key)
    || (data.palaceParents || []).find(record => String(record.id) === key);
  if (!record) return 'unavailable';
  const parentId = parentIdOf(key);
  // An explicitly reserved original parent reserves every child, unless a later
  // inventory overlay intentionally supplies independent child states.
  if ((data.reservedParents || []).includes(parentId)) return 'reserved';
  return normalizeStatus(record.status) || 'unavailable';
}

function allocationOf(data, record) {
  const parent = Number(record.parentId ?? parentIdOf(record.id));
  // The explicit allocation table takes priority over a stale label in a sheet.
  for (const group of ['petroleum', 'imam']) {
    if ((data.allocation?.[group] || []).includes(parent)) return group;
  }
  return null;
}

/**
 * Returns palace parent records, replacing only the permitted university
 * parents with their A/B children. No hidden child can reappear through another
 * surface when that surface consumes this same result.
 *
 * availability(id) optionally supplies the local reservation engine's true
 * inventory status. Unknown/undefined overrides fall back to base inventory.
 */
export function visibleRecords(data, state = {}, { availability } = {}) {
  const platform = Object.hasOwn(PLATFORMS, state.platform) ? state.platform : 'public';
  const descriptor = PLATFORMS[platform];
  const mode = MODE_ALIASES[state.mapMode] || 'both';
  const filterOn = descriptor.university !== null && state.universityFilter !== false;
  const inventory = id => normalizeStatus(typeof availability === 'function' ? availability(String(id)) : null) || baseAvailability(data, id);
  const children = new Map();
  for (const record of data.units || []) {
    const parentId = Number(record.parentId ?? parentIdOf(record.id));
    if (!children.has(parentId)) children.set(parentId, []);
    children.get(parentId).push(record);
  }
  const splitGroups = platform === 'sales'
    ? new Set(mode === 'both' ? ['petroleum', 'imam'] : mode === 'whole' ? [] : [mode])
    : new Set(descriptor.university ? [descriptor.university] : []);
  const result = [];
  for (const parent of data.palaceParents || []) {
    const parentId = Number(parent.parentId ?? parentIdOf(parent.id));
    const allocation = allocationOf(data, parent);
    const siblings = children.get(parentId) || [];
    const showChildren = allocation && splitGroups.has(allocation) && siblings.length > 0;
    const records = showChildren ? [...siblings].sort((a, b) => String(a.id).localeCompare(String(b.id), 'en', { numeric: true })) : [parent];
    for (const record of records) {
      const isChild = Boolean(record.section);
      const allocatedWhole = Boolean(allocation && !isChild);
      let actual = inventory(record.id);
      // A consultant may select an unsplit allocation only while its complete
      // A/B inventory is free. A partial reservation blocks the overlapping
      // whole parcel; it does not reserve the other independent child.
      let wholeSelectionAvailable = false;
      if (platform === 'sales' && allocatedWhole && siblings.length) {
        const states = siblings.map(child => inventory(child.id));
        const sections = new Set(siblings.map(child => child.section));
        wholeSelectionAvailable = siblings.length === 2 && sections.has('A') && sections.has('B')
          && actual === 'available' && states.every(status => status === 'available');
        actual = actual === 'reserved' || states.includes('reserved') ? 'reserved'
          : wholeSelectionAvailable ? 'available' : 'unavailable';
      }
      const outsideOwnAllocation = Boolean(descriptor.university && allocation !== descriptor.university);
      const forcedReserved = allocatedWhole && platform !== 'sales';
      const displayStatus = forcedReserved ? 'reserved' : actual;
      const faded = filterOn && outsideOwnAllocation;
      const selectableInventory = wholeSelectionAvailable || record.selectableInventory === true;
      const selectable = selectableInventory && actual === 'available'
        && (!allocatedWhole || wholeSelectionAvailable) && !faded;
      result.push({
        ...record,
        university: allocation,
        inventoryStatus: actual,
        displayStatus,
        selectableInventory,
        selectable,
        faded,
        allocatedWhole,
        wholeSelectionAvailable,
        displayOnly: !selectable,
        allocationHidden: platform === 'public' && Boolean(allocation),
        platform,
        priceVisible: !allocatedWhole && typeof record.priceSar === 'number' && Number.isFinite(record.priceSar)
      });
    }
  }
  return result;
}
