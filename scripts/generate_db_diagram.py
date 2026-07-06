#!/usr/bin/env python3
from __future__ import annotations

import argparse
import sys
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from db.base import Base  # noqa: E402
import db.models  # noqa: F401,E402


OUTPUT_PATH = ROOT / "docs" / "warehouse_db_diagram.png"
JPG_OUTPUT_PATH = ROOT / "docs" / "warehouse_db_diagram.jpg"

CANVAS_BG = (249, 250, 252, 255)
TABLE_BG = (255, 255, 255, 255)
TABLE_BORDER = (121, 142, 168, 180)
TABLE_TEXT = (30, 47, 77, 255)
MUTED_TEXT = (92, 110, 138, 255)
EDGE_COLOR = (94, 109, 139, 80)
TITLE_COLOR = (26, 35, 51, 255)
SUBTITLE_COLOR = (94, 110, 138, 255)


@dataclass(frozen=True)
class SectionSpec:
    key: str
    title: str
    subtitle: str
    note: str
    x: int
    y: int
    width: int
    height: int
    fill: tuple[int, int, int, int]
    header_fill: tuple[int, int, int, int]
    table_header_fill: tuple[int, int, int, int]
    columns: list[list[str]]


@dataclass
class TableRender:
    name: str
    display_name: str
    section_key: str
    x: int
    y: int
    width: int
    height: int
    header_height: int
    row_height: int
    column_names: list[str]

    @property
    def left(self) -> int:
        return self.x

    @property
    def right(self) -> int:
        return self.x + self.width

    @property
    def top(self) -> int:
        return self.y

    @property
    def bottom(self) -> int:
        return self.y + self.height

    @property
    def center_y(self) -> int:
        return self.y + (self.height // 2)

    def row_y(self, column_name: str) -> int:
        try:
            index = self.column_names.index(column_name)
        except ValueError:
            return self.center_y
        return self.y + self.header_height + 10 + (index * self.row_height) + (self.row_height // 2)


DISPLAY_NAMES = {
    "org_units": "org_units (Plant Master)",
}


IMAGE_WIDTH = 4300
IMAGE_HEIGHT = 3120
MARGIN_X = 38
TOP_Y = 70
SECTION_GAP = 26


SECTIONS: list[SectionSpec] = [
    SectionSpec(
        key="platform",
        title="1. PLATFORM, RBAC & AUTHENTICATION",
        subtitle="Users, roles, permissions, authentication and security controls",
        note="RBAC links users -> roles -> permissions. Auth policy and MFA live here.",
        x=MARGIN_X,
        y=TOP_Y,
        width=2060,
        height=1180,
        fill=(237, 244, 255, 255),
        header_fill=(217, 231, 250, 255),
        table_header_fill=(224, 236, 252, 255),
        columns=[
            ["users", "user_sessions", "password_reset_tokens"],
            ["roles", "user_roles", "role_permissions"],
            ["permissions", "features", "user_mfa", "mfa_challenges", "mfa_setup_tokens"],
            ["auth_policies", "settings", "audit_logs", "rbac_audit_logs", "rbac_user_permission_versions", "rbac_company_permission_versions"],
        ],
    ),
    SectionSpec(
        key="approvals",
        title="2. APPROVAL WORKFLOW",
        subtitle="Workflow setup, approval requests and approval task execution",
        note="Approval tasks are tied to workflows, steps, actions, comments and task audit entries.",
        x=MARGIN_X + 2060 + SECTION_GAP,
        y=TOP_Y,
        width=2138,
        height=1180,
        fill=(239, 249, 239, 255),
        header_fill=(219, 239, 220, 255),
        table_header_fill=(227, 243, 228, 255),
        columns=[
            ["approval_workflows", "approval_workflow_mappings"],
            ["approval_steps", "approval_requests"],
            ["approval_tasks"],
            ["approval_actions", "task_comments", "task_audit_logs"],
        ],
    ),
    SectionSpec(
        key="master",
        title="3. LOCATION HIERARCHY & WAREHOUSE MASTER",
        subtitle="Plant, warehouse, storage structure, supplier and purchase-order master data",
        note="Plant is not a separate table: plant records are stored in org_units where type = 'PLANT'.",
        x=MARGIN_X,
        y=TOP_Y + 1180 + SECTION_GAP,
        width=1480,
        height=1480,
        fill=(255, 248, 234, 255),
        header_fill=(249, 233, 195, 255),
        table_header_fill=(252, 239, 211, 255),
        columns=[
            ["org_units", "warehouses", "storage_locations"],
            ["role_org_units", "user_org_units", "storage_types", "bins"],
            ["materials", "material_batches", "movement_types"],
            ["suppliers", "storage_units", "purchase_orders", "purchase_order_items"],
        ],
    ),
    SectionSpec(
        key="execution",
        title="4. WAREHOUSE OPERATIONS",
        subtitle="Goods receipt, task execution, labels and follow-up warehouse actions",
        note="Execution objects connect documents, line items, labels, warehouse tasks and scan history.",
        x=MARGIN_X + 1480 + SECTION_GAP,
        y=TOP_Y + 1180 + SECTION_GAP,
        width=1420,
        height=1480,
        fill=(244, 240, 255, 255),
        header_fill=(229, 222, 250, 255),
        table_header_fill=(236, 231, 252, 255),
        columns=[
            ["warehouse_documents"],
            ["warehouse_document_items"],
            ["warehouse_labels", "warehouse_task_scans"],
            ["warehouse_tasks"],
        ],
    ),
    SectionSpec(
        key="inventory",
        title="5. INVENTORY & PHYSICAL COUNT",
        subtitle="Stock positions, inventory movements and physical verification",
        note="Inventory tables track live quant stock, movement history and physical inventory count variance.",
        x=MARGIN_X + 1480 + SECTION_GAP + 1420 + SECTION_GAP,
        y=TOP_Y + 1180 + SECTION_GAP,
        width=1272,
        height=900,
        fill=(255, 239, 241, 255),
        header_fill=(250, 221, 226, 255),
        table_header_fill=(252, 229, 233, 255),
        columns=[
            ["inventory_quants", "physical_inventory_documents"],
            ["inventory_transactions", "physical_inventory_items"],
        ],
    ),
    SectionSpec(
        key="comms",
        title="6. COMMUNICATIONS & NOTIFICATIONS",
        subtitle="Email template configuration and delivery log tracking",
        note="Email mappings choose templates by event code, and email logs record delivery outcome.",
        x=MARGIN_X + 1480 + SECTION_GAP + 1420 + SECTION_GAP,
        y=TOP_Y + 1180 + SECTION_GAP + 900 + SECTION_GAP,
        width=1272,
        height=554,
        fill=(242, 245, 248, 255),
        header_fill=(225, 231, 238, 255),
        table_header_fill=(233, 237, 243, 255),
        columns=[
            ["email_templates", "email_logs"],
            ["email_template_mappings"],
        ],
    ),
]


def load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Supplemental/Helvetica.ttc",
    ]
    for candidate in candidates:
        if Path(candidate).exists():
            try:
                return ImageFont.truetype(candidate, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


TITLE_FONT = load_font(34, bold=True)
SECTION_TITLE_FONT = load_font(18, bold=True)
SECTION_SUBTITLE_FONT = load_font(12, bold=False)
TABLE_TITLE_FONT = load_font(12, bold=True)
ROW_FONT = load_font(9, bold=False)
NOTE_FONT = load_font(11, bold=False)
LEGEND_FONT = load_font(11, bold=False)
FOOTER_FONT = load_font(12, bold=False)


def draw_text(draw: ImageDraw.ImageDraw, position: tuple[int, int], text: str, font, fill) -> None:
    draw.text(position, text, font=font, fill=fill)


def text_width(draw: ImageDraw.ImageDraw, text: str, font) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    return bbox[2] - bbox[0]


def format_type(type_text: str) -> str:
    mapping = {
        "VARCHAR": "STR",
        "CHAR": "UUID",
        "INTEGER": "INT",
        "DATETIME": "DT",
        "BOOLEAN": "BOOL",
        "NUMERIC": "NUM",
        "DATE": "DATE",
        "TEXT": "TXT",
        "JSON": "JSON",
    }
    for prefix, short in mapping.items():
        if type_text.startswith(prefix):
            return short
    return type_text


def format_column(column) -> str:
    tags: list[str] = []
    if column.primary_key:
        tags.append("PK")
    if column.foreign_keys:
        tags.append("FK")
    prefix = f"[{'/'.join(tags)}] " if tags else ""
    nullable = " ?" if column.nullable and not column.primary_key else ""
    return f"{prefix}{column.name}: {format_type(str(column.type))}{nullable}"


def rounded_box(draw: ImageDraw.ImageDraw, coords: tuple[int, int, int, int], radius: int, fill, outline, width: int = 2) -> None:
    draw.rounded_rectangle(coords, radius=radius, fill=fill, outline=outline, width=width)


def table_height_for(table) -> int:
    return 34 + (len(table.columns) * 14) + 16


def build_layout() -> tuple[dict[str, TableRender], dict[str, str]]:
    metadata = Base.metadata
    assigned: dict[str, str] = {}
    layout: dict[str, TableRender] = {}

    for section in SECTIONS:
        column_gap = 18
        padding_x = 18
        padding_top = 74
        table_gap_y = 18
        inner_width = section.width - (padding_x * 2)
        column_count = len(section.columns)
        column_width = (inner_width - (column_gap * (column_count - 1))) // column_count
        for col_index, table_names in enumerate(section.columns):
            cursor_y = section.y + padding_top
            x = section.x + padding_x + (col_index * (column_width + column_gap))
            for table_name in table_names:
                table = metadata.tables[table_name]
                render = TableRender(
                    name=table_name,
                    display_name=DISPLAY_NAMES.get(table_name, table_name),
                    section_key=section.key,
                    x=x,
                    y=cursor_y,
                    width=column_width,
                    height=table_height_for(table),
                    header_height=30,
                    row_height=14,
                    column_names=[column.name for column in table.columns],
                )
                layout[table_name] = render
                assigned[table_name] = section.key
                cursor_y += render.height + table_gap_y

    missing = set(metadata.tables) - set(assigned)
    if missing:
        raise RuntimeError(f"Unassigned tables in diagram spec: {sorted(missing)}")
    return layout, assigned


def route_points(source: TableRender, target: TableRender, source_column: str) -> list[tuple[int, int]]:
    start_y = source.row_y(source_column)
    end_y = target.center_y

    if source.right <= target.left:
        start = (source.right, start_y)
        end = (target.left, end_y)
        mid_x = (start[0] + end[0]) // 2
        return [start, (mid_x, start[1]), (mid_x, end[1]), end]

    if target.right <= source.left:
        start = (source.left, start_y)
        end = (target.right, end_y)
        mid_x = (start[0] + end[0]) // 2
        return [start, (mid_x, start[1]), (mid_x, end[1]), end]

    if source.top < target.top:
        start = (source.x + (source.width // 2), source.bottom)
        end = (target.x + (target.width // 2), target.top)
        mid_y = (start[1] + end[1]) // 2
        return [start, (start[0], mid_y), (end[0], mid_y), end]

    start = (source.x + (source.width // 2), source.top)
    end = (target.x + (target.width // 2), target.bottom)
    mid_y = (start[1] + end[1]) // 2
    return [start, (start[0], mid_y), (end[0], mid_y), end]


def draw_polyline(draw: ImageDraw.ImageDraw, points: list[tuple[int, int]], fill, width: int = 2) -> None:
    for index in range(len(points) - 1):
        draw.line([points[index], points[index + 1]], fill=fill, width=width)


def draw_arrow(draw: ImageDraw.ImageDraw, end: tuple[int, int], previous: tuple[int, int], fill) -> None:
    ex, ey = end
    px, py = previous
    size = 5
    if ex == px:
        if ey > py:
            draw.polygon([(ex, ey), (ex - size, ey - size), (ex + size, ey - size)], fill=fill)
        else:
            draw.polygon([(ex, ey), (ex - size, ey + size), (ex + size, ey + size)], fill=fill)
    else:
        if ex > px:
            draw.polygon([(ex, ey), (ex - size, ey - size), (ex - size, ey + size)], fill=fill)
        else:
            draw.polygon([(ex, ey), (ex + size, ey - size), (ex + size, ey + size)], fill=fill)


def render_diagram(output_path: Path) -> list[Path]:
    metadata = Base.metadata
    layout, section_lookup = build_layout()

    image = Image.new("RGBA", (IMAGE_WIDTH, IMAGE_HEIGHT), CANVAS_BG)
    draw = ImageDraw.Draw(image)

    draw_text(draw, (MARGIN_X, 20), "WAREHOUSE MANAGEMENT SYSTEM - DATABASE ER DIAGRAM", TITLE_FONT, TITLE_COLOR)
    draw_text(
        draw,
        (MARGIN_X, 54),
        "Generated from SQLAlchemy models. Plant references use org_units.type = 'PLANT'.",
        FOOTER_FONT,
        SUBTITLE_COLOR,
    )

    for section in SECTIONS:
        rounded_box(
            draw,
            (section.x, section.y, section.x + section.width, section.y + section.height),
            radius=18,
            fill=section.fill,
            outline=(180, 192, 208, 255),
            width=2,
        )
        rounded_box(
            draw,
            (section.x + 10, section.y + 10, section.x + section.width - 10, section.y + 52),
            radius=12,
            fill=section.header_fill,
            outline=section.header_fill,
            width=1,
        )
        draw_text(draw, (section.x + 18, section.y + 18), section.title, SECTION_TITLE_FONT, TITLE_COLOR)
        draw_text(draw, (section.x + 18, section.y + 42), section.subtitle, SECTION_SUBTITLE_FONT, MUTED_TEXT)
        draw_text(draw, (section.x + 18, section.y + section.height - 26), section.note, NOTE_FONT, MUTED_TEXT)

    for table in metadata.tables.values():
        source = layout[table.name]
        for column in table.columns:
            for fk in column.foreign_keys:
                target_name = fk.column.table.name
                if target_name not in layout:
                    continue
                points = route_points(source, layout[target_name], column.name)
                draw_polyline(draw, points, EDGE_COLOR, width=2)
                draw_arrow(draw, points[-1], points[-2], EDGE_COLOR)

    for section in SECTIONS:
        for column_list in section.columns:
            for table_name in column_list:
                table = metadata.tables[table_name]
                render = layout[table_name]
                rounded_box(
                    draw,
                    (render.x, render.y, render.right, render.bottom),
                    radius=10,
                    fill=TABLE_BG,
                    outline=TABLE_BORDER,
                    width=2,
                )
                rounded_box(
                    draw,
                    (render.x, render.y, render.right, render.y + render.header_height),
                    radius=10,
                    fill=section.table_header_fill,
                    outline=TABLE_BORDER,
                    width=2,
                )
                draw.rectangle(
                    (render.x, render.y + render.header_height - 10, render.right, render.y + render.header_height),
                    fill=section.table_header_fill,
                    outline=section.table_header_fill,
                )
                header_text = render.display_name
                draw_text(draw, (render.x + 10, render.y + 8), header_text, TABLE_TITLE_FONT, TABLE_TEXT)
                for index, column in enumerate(table.columns):
                    label = format_column(column)
                    row_y = render.y + render.header_height + 8 + (index * render.row_height)
                    draw_text(draw, (render.x + 10, row_y), label, ROW_FONT, TABLE_TEXT)

    legend_x = MARGIN_X
    legend_y = IMAGE_HEIGHT - 300
    legend_w = 900
    legend_h = 230
    rounded_box(
        draw,
        (legend_x, legend_y, legend_x + legend_w, legend_y + legend_h),
        radius=16,
        fill=(255, 255, 255, 255),
        outline=(180, 192, 208, 255),
        width=2,
    )
    draw_text(draw, (legend_x + 18, legend_y + 16), "Legend", SECTION_TITLE_FONT, TITLE_COLOR)
    draw_text(draw, (legend_x + 18, legend_y + 48), "[PK] = Primary Key", LEGEND_FONT, TABLE_TEXT)
    draw_text(draw, (legend_x + 18, legend_y + 68), "[FK] = Foreign Key", LEGEND_FONT, TABLE_TEXT)
    draw_text(draw, (legend_x + 18, legend_y + 88), "? = Nullable field", LEGEND_FONT, TABLE_TEXT)
    draw_text(draw, (legend_x + 18, legend_y + 108), "Connector lines show foreign-key relationships between tables.", LEGEND_FONT, TABLE_TEXT)
    draw_text(draw, (legend_x + 18, legend_y + 140), "Plant master note: org_units stores company / plant hierarchy using the 'type' column.", LEGEND_FONT, TABLE_TEXT)
    draw_text(draw, (legend_x + 18, legend_y + 172), f"Total tables: {len(metadata.tables)}", LEGEND_FONT, TABLE_TEXT)
    draw_text(draw, (legend_x + 18, legend_y + 192), f"Generated on: {date.today().isoformat()}", LEGEND_FONT, TABLE_TEXT)

    summary_x = IMAGE_WIDTH - 980
    summary_y = IMAGE_HEIGHT - 300
    summary_w = 940
    summary_h = 230
    rounded_box(
        draw,
        (summary_x, summary_y, summary_x + summary_w, summary_y + summary_h),
        radius=16,
        fill=(255, 255, 255, 255),
        outline=(180, 192, 208, 255),
        width=2,
    )
    draw_text(draw, (summary_x + 18, summary_y + 16), "Process Mapping", SECTION_TITLE_FONT, TITLE_COLOR)
    lines = [
        "PO / Goods Receipt -> warehouse_documents -> warehouse_document_items",
        "Label Print / Reprint -> warehouse_labels -> storage_units",
        "PutAway / Transfer -> warehouse_tasks -> warehouse_task_scans -> inventory_transactions",
        "Stock Snapshot -> inventory_quants",
        "Physical Inventory -> physical_inventory_documents -> physical_inventory_items",
    ]
    line_y = summary_y + 50
    for line in lines:
        draw_text(draw, (summary_x + 18, line_y), line, LEGEND_FONT, TABLE_TEXT)
        line_y += 28

    output_path.parent.mkdir(parents=True, exist_ok=True)
    rgb_image = image.convert("RGB")
    rgb_image.save(output_path)

    generated_paths = [output_path]
    jpg_path = JPG_OUTPUT_PATH if output_path.suffix.lower() == ".png" else output_path.with_suffix(".jpg")
    rgb_image.save(jpg_path, quality=92)
    if jpg_path != output_path:
        generated_paths.append(jpg_path)

    return generated_paths


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate a grouped DB ER diagram image from SQLAlchemy models.")
    parser.add_argument("--output", default=str(OUTPUT_PATH), help="Output image path")
    args = parser.parse_args()
    generated = render_diagram(Path(args.output).resolve())
    for path in generated:
        print(path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
