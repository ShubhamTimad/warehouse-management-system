from modules.warehouse.service import WarehouseOpsService


class Result:
    def all(self):
        return []


class RecordingDB:
    def execute(self, statement):
        self.statement = statement
        return Result()


def test_reprint_explicit_newest_receipt_sort_preserves_default():
    db = RecordingDB()
    service = WarehouseOpsService(db)
    service.list_label_summary(sort_by="created_at", sort_order="desc")
    order = str(db.statement).split("ORDER BY")[1]
    assert "max(warehouse_documents.created_at) DESC" in order
    service.list_label_summary()
    assert "last_printed_at" in str(db.statement).split("ORDER BY")[1]


def test_pending_summary_explicit_newest_receipt_sort():
    db = RecordingDB()
    service = WarehouseOpsService(db)
    service.list_pending_print_summary(sort_by="created_at", sort_order="desc")
    order = str(db.statement).split("ORDER BY")[1]
    assert "warehouse_documents.created_at DESC" in order
