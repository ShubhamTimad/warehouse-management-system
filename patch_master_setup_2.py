import re

with open('frontend/src/features/admin/sections/master-setup-section.jsx', 'r') as f:
    content = f.read()

# 1. Add WorkspaceTabsContent for levels right after racks
tabs_content_racks = """        <WorkspaceTabsContent value="racks" className="pt-4">"""
# I need to find the entire WorkspaceTabsContent for racks and duplicate it for levels.
# Since it's big, I'll use a regex to match it.
racks_tab_pattern = re.compile(r'(<WorkspaceTabsContent value="racks" className="pt-4">.*?</WorkspaceTabsContent>)', re.DOTALL)
match = racks_tab_pattern.search(content)
if match:
    racks_tab = match.group(1)
    levels_tab = racks_tab.replace('"racks"', '"levels"')
    levels_tab = levels_tab.replace('entityMeta.racks', 'entityMeta.levels')
    levels_tab = levels_tab.replace('openCreateDialog("racks")', 'openCreateDialog("levels")')
    levels_tab = levels_tab.replace('filteredRacks', 'filteredLevels')
    levels_tab = levels_tab.replace('sortedRacks', 'sortedLevels')
    levels_tab = levels_tab.replace('rack.id', 'level.id')
    levels_tab = levels_tab.replace('rack.rack_code', 'level.level_code')
    levels_tab = levels_tab.replace('rack.rack_name', 'level.level_name')
    levels_tab = levels_tab.replace('rack.description', 'level.description')
    levels_tab = levels_tab.replace('rack.is_active', 'level.is_active')
    levels_tab = levels_tab.replace('rack.station_id', 'level.rack_id')
    levels_tab = levels_tab.replace('stationsById.get', 'racksById.get')
    levels_tab = levels_tab.replace('?.station_code', '?.rack_code')
    levels_tab = levels_tab.replace('Station', 'Rack')
    
    # insert after racks_tab
    content = content.replace(racks_tab, racks_tab + '\n\n' + levels_tab)
else:
    print("Could not find racks tab")

# 2. Update Bins to use Level instead of Rack
bins_tab_pattern = re.compile(r'(<WorkspaceTabsContent value="destination-bins" className="pt-4">.*?</WorkspaceTabsContent>)', re.DOTALL)
match2 = bins_tab_pattern.search(content)
if match2:
    bins_tab = match2.group(1)
    # Replace Table headers and columns
    bins_tab = bins_tab.replace('<AdminTableHeadCell>Rack</AdminTableHeadCell>', '<AdminTableHeadCell>Level</AdminTableHeadCell>')
    bins_tab = bins_tab.replace('{racksById.get(bin.rack_id)?.rack_code ?? "-"}', '{levelsById.get(bin.level_id)?.level_code ?? "-"}')
    content = content.replace(match2.group(1), bins_tab)
else:
    print("Could not find bins tab")


with open('frontend/src/features/admin/sections/master-setup-section.jsx', 'w') as f:
    f.write(content)
