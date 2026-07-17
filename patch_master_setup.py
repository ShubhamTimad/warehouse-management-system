import re

with open('frontend/src/features/admin/sections/master-setup-section.jsx', 'r') as f:
    content = f.read()

# 1. resolveLevelHierarchy
resolve_level = """function resolveLevelHierarchy(
  level,
  racksById,
  stationsById,
  storageLocationsById,
  warehousesById,
  plantsById,
) {
  const rack = racksById.get(level.rack_id);
  const station = rack ? stationsById.get(rack.station_id) : undefined;
  const storageLocation = station
    ? storageLocationsById.get(station.storage_location_id)
    : undefined;
  const warehouse = storageLocation
    ? warehousesById.get(storageLocation.warehouse_id)
    : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { rack, station, storageLocation, warehouse, plant };
}
"""
content = content.replace('export function MasterSetupSection(', resolve_level + '\nexport function MasterSetupSection(')

# 2. resolveBinHierarchy updates
resolve_bin_old = """  const station = bin.station_id ? stationsById.get(bin.station_id) : undefined;
  const rack = bin.rack_id ? racksById.get(bin.rack_id) : undefined;
  return { storageType, storageLocation, warehouse, plant, station, rack };"""
resolve_bin_new = """  const level = bin.level_id ? levelsById.get(bin.level_id) : undefined;
  const rack = level ? racksById.get(level.rack_id) : undefined;
  const station = rack ? stationsById.get(rack.station_id) : undefined;
  return { storageType, storageLocation, warehouse, plant, station, rack, level };"""
content = content.replace(resolve_bin_old, resolve_bin_new)

# Add levelsById to resolveBinHierarchy signature
content = content.replace('  stationsById,\n  racksById,\n) {', '  stationsById,\n  racksById,\n  levelsById,\n) {')
content = content.replace('          stationsById,\n          racksById,\n        );', '          stationsById,\n          racksById,\n          levelsById,\n        );')

# 3. MasterSetupSection props
props_replace = """  stations,
  racks,
  bins,"""
props_new = """  stations,
  racks,
  levels,
  bins,"""
content = content.replace(props_replace, props_new)

props_replace2 = """  sortedStations,
  sortedRacks,
  sortedBins,"""
props_new2 = """  sortedStations,
  sortedRacks,
  sortedLevels,
  sortedBins,"""
content = content.replace(props_replace2, props_new2)

props_replace3 = """  stationsById,
  racksById,"""
props_new3 = """  stationsById,
  racksById,
  levelsById,"""
content = content.replace(props_replace3, props_new3)

props_replace4 = """  stationWarehouses,
  rackWarehouses,
  binWarehouses,"""
props_new4 = """  stationWarehouses,
  rackWarehouses,
  levelWarehouses,
  binWarehouses,"""
content = content.replace(props_replace4, props_new4)

props_replace5 = """  storageLocationsForRack,
  storageLocationsForBin,"""
props_new5 = """  storageLocationsForRack,
  storageLocationsForLevel,
  storageLocationsForBin,"""
content = content.replace(props_replace5, props_new5)

props_replace6 = """  stationsForRack,
  stationsForBin,
  racksForBin,"""
props_new6 = """  stationsForRack,
  stationsForLevel,
  stationsForBin,
  racksForLevel,
  racksForBin,
  levelsForBin,"""
content = content.replace(props_replace6, props_new6)

props_replace7 = """  stationForm,
  rackForm,
  binForm,"""
props_new7 = """  stationForm,
  rackForm,
  levelForm,
  binForm,"""
content = content.replace(props_replace7, props_new7)

props_replace8 = """  emptyStationForm,
  emptyRackForm,
  emptyBinForm,"""
props_new8 = """  emptyStationForm,
  emptyRackForm,
  emptyLevelForm,
  emptyBinForm,"""
content = content.replace(props_replace8, props_new8)

props_replace9 = """  setStationForm,
  setRackForm,
  setBinForm,"""
props_new9 = """  setStationForm,
  setRackForm,
  setLevelForm,
  setBinForm,"""
content = content.replace(props_replace9, props_new9)

props_replace10 = """  onCreateStation,
  onCreateRack,
  onCreateBin,"""
props_new10 = """  onCreateStation,
  onCreateRack,
  onCreateLevel,
  onCreateBin,"""
content = content.replace(props_replace10, props_new10)


# 4. filteredLevels
filtered_levels = """  const filteredLevels = useMemo(
    () =>
      sortedLevels.filter((level) => {
        if (!normalizedSearch) return true;
        const { rack, station, storageLocation, warehouse, plant } =
          resolveLevelHierarchy(
            level,
            racksById,
            stationsById,
            storageLocationsById,
            warehousesById,
            plantsById,
          );
        return (
          level.level_code.toLowerCase().includes(normalizedSearch) ||
          level.level_name.toLowerCase().includes(normalizedSearch) ||
          (level.description ?? "").toLowerCase().includes(normalizedSearch) ||
          (rack?.rack_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (station?.station_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ?? "")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ?? "").toLowerCase().includes(normalizedSearch)
        );
      }),
    [
      normalizedSearch,
      plantsById,
      sortedLevels,
      racksById,
      stationsById,
      storageLocationsById,
      warehousesById,
    ],
  );
"""
content = content.replace('  function openCreateDialog(entity) {', filtered_levels + '\n  function openCreateDialog(entity) {')


# 5. filteredBins search update
filtered_bins_search_old = """          (rack?.rack_code ?? "").toLowerCase().includes(normalizedSearch) ||"""
filtered_bins_search_new = """          (rack?.rack_code ?? "").toLowerCase().includes(normalizedSearch) ||
          (level?.level_code ?? "").toLowerCase().includes(normalizedSearch) ||"""
content = content.replace(filtered_bins_search_old, filtered_bins_search_new)

# 6. submitCreate and clearCreateForm
submit_create_rack = """      case "racks": {
        const stationObj = stationsById.get(rackForm.station_id);
        createdQrTarget = {
          targetType: "RACK",
          code: rackForm.rack_code.trim(),
          title: rackForm.rack_name.trim(),
          stationCode: stationObj?.station_code,
          subtitle: stationObj?.station_name,
        };
        success = await onCreateRack();
        break;
      }"""
submit_create_level = """      case "levels": {
        const rackObj = racksById.get(levelForm.rack_id);
        createdQrTarget = {
          targetType: "LEVEL",
          code: levelForm.level_code.trim(),
          title: levelForm.level_name.trim(),
          rackCode: rackObj?.rack_code,
          subtitle: rackObj?.rack_name,
        };
        success = await onCreateLevel();
        break;
      }"""
content = content.replace(submit_create_rack, submit_create_rack + '\n' + submit_create_level)

clear_rack = """      case "racks":
        setRackForm(emptyRackForm);
        break;"""
clear_level = """      case "levels":
        setLevelForm(emptyLevelForm);
        break;"""
content = content.replace(clear_rack, clear_rack + '\n' + clear_level)

# 7. entityMeta
meta_racks = """    racks: {
      title: "Racks",
      description: "Rack units linked to specific stations.",
      searchPlaceholder: "Search rack code, name, or description",
      createLabel: "Create rack",
      total: sortedRacks.length,
      filtered: filteredRacks.length,
    },"""
meta_levels = """    levels: {
      title: "Levels",
      description: "Levels or shelves within a rack.",
      searchPlaceholder: "Search level code, name, or description",
      createLabel: "Create level",
      total: sortedLevels.length,
      filtered: filteredLevels.length,
    },"""
content = content.replace(meta_racks, meta_racks + '\n' + meta_levels)

# 8. KpiCard
kpi_racks = """        <KpiCard
          label="Racks"
          value={racks.length.toLocaleString()}
          icon={Layers}
          accent={activeTab === "racks"}
          onClick={() => setActiveTab("racks")}
        />"""
kpi_levels = """        <KpiCard
          label="Levels"
          value={levels.length.toLocaleString()}
          icon={Layers}
          accent={activeTab === "levels"}
          onClick={() => setActiveTab("levels")}
        />"""
content = content.replace(kpi_racks, kpi_racks + '\n\n' + kpi_levels)

# 9. WorkspaceTabsTrigger
trigger_racks = """          <WorkspaceTabsTrigger value="racks">Racks</WorkspaceTabsTrigger>"""
trigger_levels = """          <WorkspaceTabsTrigger value="levels">Levels</WorkspaceTabsTrigger>"""
content = content.replace(trigger_racks, trigger_racks + '\n' + trigger_levels)

with open('frontend/src/features/admin/sections/master-setup-section.jsx', 'w') as f:
    f.write(content)
