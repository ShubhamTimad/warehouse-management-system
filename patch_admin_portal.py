import re

with open('frontend/src/pages/admin-portal.jsx', 'r') as f:
    content = f.read()

# 1. Imports
content = content.replace('EMPTY_RACK_FORM,', 'EMPTY_RACK_FORM,\n  EMPTY_LEVEL_FORM,')
content = content.replace('createRack,', 'createRack,\n  createLevel,')

# 2. State
content = content.replace('const [racks, setRacks] = useState([]);', 'const [racks, setRacks] = useState([]);\n  const [levels, setLevels] = useState([]);')
content = content.replace('const [rackForm, setRackForm] = useState(EMPTY_RACK_FORM);', 'const [rackForm, setRackForm] = useState(EMPTY_RACK_FORM);\n  const [levelForm, setLevelForm] = useState(EMPTY_LEVEL_FORM);')

# 3. resetAdminTabEntry
content = content.replace('setRackForm(EMPTY_RACK_FORM);', 'setRackForm(EMPTY_RACK_FORM);\n        setLevelForm(EMPTY_LEVEL_FORM);')

# 4. sorted
sorted_racks = """  const sortedRacks = useMemo(
    () =>
      [...racks].sort((left, right) =>
        left.rack_code.localeCompare(right.rack_code),
      ),
    [racks],
  );"""
sorted_levels = """  const sortedLevels = useMemo(
    () =>
      [...levels].sort((left, right) =>
        left.level_code.localeCompare(right.level_code),
      ),
    [levels],
  );"""
content = content.replace(sorted_racks, sorted_racks + '\n' + sorted_levels)

# 5. byId
byId_racks = """  const racksById = useMemo(
    () => new Map(racks.map((r) => [r.id, r])),
    [racks],
  );"""
byId_levels = """  const levelsById = useMemo(
    () => new Map(levels.map((l) => [l.id, l])),
    [levels],
  );"""
content = content.replace(byId_racks, byId_racks + '\n' + byId_levels)

# 6. warehouses
wh_racks = """  const rackWarehouses = useMemo(
    () =>
      rackForm.plant_id
        ? sortedWarehouses.filter(
            (warehouse) => String(warehouse.plant_id) === rackForm.plant_id,
          )
        : sortedWarehouses,
    [sortedWarehouses, rackForm.plant_id],
  );"""
wh_levels = """  const levelWarehouses = useMemo(
    () =>
      levelForm.plant_id
        ? sortedWarehouses.filter(
            (warehouse) => String(warehouse.plant_id) === levelForm.plant_id,
          )
        : sortedWarehouses,
    [sortedWarehouses, levelForm.plant_id],
  );"""
content = content.replace(wh_racks, wh_racks + '\n' + wh_levels)

# 7. locations
loc_racks = """  const storageLocationsForRack = useMemo(
    () =>
      rackForm.warehouse_id
        ? sortedStorageLocations.filter(
            (location) => location.warehouse_id === rackForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, rackForm.warehouse_id],
  );"""
loc_levels = """  const storageLocationsForLevel = useMemo(
    () =>
      levelForm.warehouse_id
        ? sortedStorageLocations.filter(
            (location) => location.warehouse_id === levelForm.warehouse_id,
          )
        : sortedStorageLocations,
    [sortedStorageLocations, levelForm.warehouse_id],
  );"""
content = content.replace(loc_racks, loc_racks + '\n' + loc_levels)

# 8. stations
stat_racks = """  const stationsForRack = useMemo(
    () =>
      rackForm.storage_location_id
        ? sortedStations.filter(
            (station) =>
              station.storage_location_id === rackForm.storage_location_id,
          )
        : sortedStations,
    [sortedStations, rackForm.storage_location_id],
  );"""
stat_levels = """  const stationsForLevel = useMemo(
    () =>
      levelForm.storage_location_id
        ? sortedStations.filter(
            (station) =>
              station.storage_location_id === levelForm.storage_location_id,
          )
        : sortedStations,
    [sortedStations, levelForm.storage_location_id],
  );"""
content = content.replace(stat_racks, stat_racks + '\n' + stat_levels)

# 9. racks and levels
rack_levels = """  const racksForLevel = useMemo(
    () =>
      levelForm.station_id
        ? sortedRacks.filter((rack) => rack.station_id === levelForm.station_id)
        : sortedRacks,
    [sortedRacks, levelForm.station_id],
  );"""
levels_bin = """  const levelsForBin = useMemo(
    () =>
      binForm.rack_id
        ? sortedLevels.filter((level) => level.rack_id === binForm.rack_id)
        : sortedLevels,
    [sortedLevels, binForm.rack_id],
  );"""
content = content.replace('  const racksForBin', rack_levels + '\n' + levels_bin + '\n  const racksForBin')

# 10. refreshMasterData
refresh_masters = "    setRacks(data.racks);"
content = content.replace(refresh_masters, refresh_masters + "\n    setLevels(data.levels);")

# 11. loadAdminData
load_admin = "      setRacks(data.racks);"
content = content.replace(load_admin, load_admin + "\n      setLevels(data.levels);")

# 12. handleCreateLevel
handle_rack = """  async function handleCreateRack() {
    if (
      !rackForm.station_id ||
      !rackForm.rack_code.trim() ||
      !rackForm.rack_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Station, rack code, and rack name are required.",
      });
      return false;
    }

    setWorking("create-rack");
    setFlash(null);

    try {
      await createRack(rackForm);
      setRackForm(EMPTY_RACK_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Rack created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the rack."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }"""
handle_level = """  async function handleCreateLevel() {
    if (
      !levelForm.rack_id ||
      !levelForm.level_code.trim() ||
      !levelForm.level_name.trim()
    ) {
      setFlash({
        type: "error",
        text: "Rack, level code, and level name are required.",
      });
      return false;
    }

    setWorking("create-level");
    setFlash(null);

    try {
      await createLevel(levelForm);
      setLevelForm(EMPTY_LEVEL_FORM);
      await refreshMasterData();
      setFlash({ type: "success", text: "Level created." });
      return true;
    } catch (caught) {
      setFlash({
        type: "error",
        text: renderAdminError(caught, "Unable to create the level."),
      });
      return false;
    } finally {
      setWorking(null);
    }
  }"""
content = content.replace(handle_rack, handle_rack + '\n\n' + handle_level)

# 13. Component props
props_1 = """                  racks={racks}"""
content = content.replace(props_1, props_1 + '\n                  levels={levels}')

props_2 = """                  sortedRacks={sortedRacks}"""
content = content.replace(props_2, props_2 + '\n                  sortedLevels={sortedLevels}')

props_3 = """                  racksById={racksById}"""
content = content.replace(props_3, props_3 + '\n                  levelsById={levelsById}')

props_4 = """                  rackWarehouses={rackWarehouses}"""
content = content.replace(props_4, props_4 + '\n                  levelWarehouses={levelWarehouses}')

props_5 = """                  storageLocationsForRack={storageLocationsForRack}"""
content = content.replace(props_5, props_5 + '\n                  storageLocationsForLevel={storageLocationsForLevel}')

props_6 = """                  stationsForRack={stationsForRack}"""
content = content.replace(props_6, props_6 + '\n                  stationsForLevel={stationsForLevel}')

props_7 = """                  racksForBin={racksForBin}"""
content = content.replace(props_7, props_7 + '\n                  racksForLevel={racksForLevel}\n                  levelsForBin={levelsForBin}')

props_8 = """                  emptyRackForm={emptyRackForm}"""
content = content.replace(props_8, props_8 + '\n                  emptyLevelForm={emptyLevelForm}')

props_9 = """                  rackForm={rackForm}"""
content = content.replace(props_9, props_9 + '\n                  levelForm={levelForm}')

props_10 = """                  setRackForm={setRackForm}"""
content = content.replace(props_10, props_10 + '\n                  setLevelForm={setLevelForm}')

props_11 = """                  onCreateRack={handleCreateRack}"""
content = content.replace(props_11, props_11 + '\n                  onCreateLevel={handleCreateLevel}')

with open('frontend/src/pages/admin-portal.jsx', 'w') as f:
    f.write(content)
