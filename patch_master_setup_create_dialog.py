import re

with open('frontend/src/features/admin/components/master-setup-create-dialog.jsx', 'r') as f:
    content = f.read()

# 1. Add levels to CREATE_DIALOG_META
meta_racks = """  racks: {
    title: "Create rack",
    description: "Add a physical rack unit under a workstation.",
    submitLabel: "Create rack",
    workingKey: "create-rack",
    size: "lg",
  },"""
meta_levels = """  levels: {
    title: "Create level",
    description: "Add a level to an existing rack.",
    submitLabel: "Create level",
    workingKey: "create-level",
    size: "lg",
  },"""
content = content.replace(meta_racks, meta_racks + '\n' + meta_levels)

# 2. Add levelSelectOptions
rack_opts = """function rackSelectOptions(racks) {
  return [
    { value: "", label: "Select a rack" },
    ...racks.map((rack) => ({
      value: rack.id,
      label: `${rack.rack_code} · ${rack.rack_name}`,
    })),
  ];
}"""
level_opts = """function levelSelectOptions(levels) {
  return [
    { value: "", label: "Select a level" },
    ...levels.map((level) => ({
      value: level.id,
      label: `${level.level_code} · ${level.level_name}`,
    })),
  ];
}"""
content = content.replace(rack_opts, rack_opts + '\n\n' + level_opts)

# 3. Add props for level
props_rack = """  stationForm,
  rackForm,
  binForm,"""
props_level = """  stationForm,
  rackForm,
  levelForm,
  binForm,"""
content = content.replace(props_rack, props_level)

props_set_rack = """  setStationForm,
  setRackForm,
  setBinForm,"""
props_set_level = """  setStationForm,
  setRackForm,
  setLevelForm,
  setBinForm,"""
content = content.replace(props_set_rack, props_set_level)

props_for_bin = """  storageTypesForBin,
  stationsForRack,
  stationsForBin,
  racksForBin,"""
props_for_level = """  storageTypesForBin,
  stationsForRack,
  stationsForLevel,
  stationsForBin,
  racksForLevel,
  racksForBin,
  levelsForBin,"""
content = content.replace(props_for_bin, props_for_level)

# 4. Add the Level creation dialog right after Racks
# Instead of a complex regex, we can find the activeDialog === "racks" block and duplicate it.
racks_dialog_pattern = re.compile(r'({activeDialog === "racks" \? \(.*?\n      \) : null})', re.DOTALL)
match = racks_dialog_pattern.search(content)
if match:
    racks_dialog = match.group(1)
    levels_dialog = racks_dialog.replace('"racks"', '"levels"')
    levels_dialog = levels_dialog.replace('Racks are created inside a plant, warehouse, storage location, and station.', 'Levels are created inside a rack.')
    levels_dialog = levels_dialog.replace('rackForm', 'levelForm')
    levels_dialog = levels_dialog.replace('setRackForm', 'setLevelForm')
    levels_dialog = levels_dialog.replace('stationsForRack', 'stationsForLevel')
    levels_dialog = levels_dialog.replace('storageLocationsForRack', 'storageLocationsForLevel')
    
    # Add Rack select in the hierarchy
    station_field = """              <MasterField label="Station">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.station_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      station_id: value,
                    }))
                  }
                  options={stationSelectOptions(stationsForLevel)}
                  disabled={!levelForm.storage_location_id}
                />
              </MasterField>"""
    rack_field = """              <MasterField label="Rack">
                <MasterFieldSelect
                  showLabelOnly
                  value={levelForm.rack_id}
                  onValueChange={(value) =>
                    setLevelForm((current) => ({
                      ...current,
                      rack_id: value,
                    }))
                  }
                  options={rackSelectOptions(racksForLevel)}
                  disabled={!levelForm.station_id}
                />
              </MasterField>"""
    levels_dialog = levels_dialog.replace(station_field, station_field + '\n' + rack_field)
    
    # Also need to reset rack_id when station changes
    levels_dialog = levels_dialog.replace('station_id: value,', 'station_id: value,\n                      rack_id: "",')
    # and when storage_location changes
    levels_dialog = levels_dialog.replace('station_id: "",', 'station_id: "",\n                      rack_id: "",')
    
    levels_dialog = levels_dialog.replace('Rack details', 'Level details')
    levels_dialog = levels_dialog.replace('Rack code', 'Level code')
    levels_dialog = levels_dialog.replace('rack_code', 'level_code')
    levels_dialog = levels_dialog.replace('RACK-1', 'LEVEL-1')
    levels_dialog = levels_dialog.replace('Rack name', 'Level name')
    levels_dialog = levels_dialog.replace('rack_name', 'level_name')
    levels_dialog = levels_dialog.replace('Rack unit 1', 'Level 1')
    
    content = content.replace(racks_dialog, racks_dialog + '\n\n' + levels_dialog)


# 5. Fix Destination bins form to remove storage_type_id and add level_id
bins_dialog_pattern = re.compile(r'({activeDialog === "destination-bins" \? \(.*?\n      \) : null})', re.DOTALL)
match2 = bins_dialog_pattern.search(content)
if match2:
    bins_dialog = match2.group(1)
    # The hierarchy should be: Plant -> Warehouse -> Storage Location -> Station -> Rack -> Level.
    bins_dialog = bins_dialog.replace('Destination bins must be linked through plant, warehouse, storage location, and storage type.', 'Destination bins must be linked through a specific level in a rack.')
    
    # Remove storage_type field completely
    storage_type_field = """              <MasterField label="Storage type">
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.storage_type_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      storage_type_id: value,
                    }))
                  }
                  options={storageTypeSelectOptions(storageTypesForBin)}
                  disabled={!binForm.storage_location_id}
                />
              </MasterField>"""
    bins_dialog = bins_dialog.replace(storage_type_field, "")
    
    # Fix 'Station (Optional)' and 'Rack (Optional)' to be required
    bins_dialog = bins_dialog.replace('Station (Optional)', 'Station')
    bins_dialog = bins_dialog.replace('Rack (Optional)', 'Rack')
    
    # Add Level dropdown
    level_field = """              <MasterField label="Level">
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.level_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({
                      ...current,
                      level_id: value,
                    }))
                  }
                  options={levelSelectOptions(levelsForBin)}
                  disabled={!binForm.rack_id}
                />
              </MasterField>"""
    
    # insert level_field after rack_field
    rack_field_bins = """              <MasterField label="Rack">
                <MasterFieldSelect
                  showLabelOnly
                  value={binForm.rack_id}
                  onValueChange={(value) =>
                    setBinForm((current) => ({ ...current, rack_id: value }))
                  }
                  options={rackSelectOptions(racksForBin)}
                  disabled={!binForm.station_id}
                />
              </MasterField>"""
    bins_dialog = bins_dialog.replace(rack_field_bins, rack_field_bins + '\n' + level_field)
    
    # Replace the reset of fields
    bins_dialog = bins_dialog.replace('storage_type_id: "",\n', '')
    bins_dialog = bins_dialog.replace('rack_id: "",', 'rack_id: "",\n                      level_id: "",')
    bins_dialog = bins_dialog.replace('rack_id: value', 'rack_id: value,\n                      level_id: ""')
    
    content = content.replace(match2.group(1), bins_dialog)

with open('frontend/src/features/admin/components/master-setup-create-dialog.jsx', 'w') as f:
    f.write(content)
