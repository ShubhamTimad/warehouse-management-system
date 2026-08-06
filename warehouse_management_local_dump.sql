--
-- PostgreSQL database dump
--

\restrict lJke4St9CMeOKBa9VWvvoR9mkGryM0q1s3KRorQ564dg45uJLFiWf9DkSXRTHM6

-- Dumped from database version 18.3 (Homebrew)
-- Dumped by pg_dump version 18.3 (Homebrew)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.warehouses DROP CONSTRAINT IF EXISTS warehouses_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_to_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_from_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_document_item_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_document_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_confirmed_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_assigned_to_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_task_scans DROP CONSTRAINT IF EXISTS warehouse_task_scans_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_task_scans DROP CONSTRAINT IF EXISTS warehouse_task_scans_scanned_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservations DROP CONSTRAINT IF EXISTS warehouse_reservations_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservations DROP CONSTRAINT IF EXISTS warehouse_reservations_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservation_items DROP CONSTRAINT IF EXISTS warehouse_reservation_items_warehouse_reservation_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservation_items DROP CONSTRAINT IF EXISTS warehouse_reservation_items_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_orders DROP CONSTRAINT IF EXISTS warehouse_orders_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_orders DROP CONSTRAINT IF EXISTS warehouse_orders_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_order_items DROP CONSTRAINT IF EXISTS warehouse_order_items_warehouse_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_order_items DROP CONSTRAINT IF EXISTS warehouse_order_items_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_last_printed_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_document_item_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_document_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_label_events DROP CONSTRAINT IF EXISTS warehouse_label_events_label_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_label_events DROP CONSTRAINT IF EXISTS warehouse_label_events_created_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_drafts DROP CONSTRAINT IF EXISTS warehouse_drafts_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_drafts DROP CONSTRAINT IF EXISTS warehouse_drafts_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS warehouse_documents_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS warehouse_documents_supplier_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS warehouse_documents_requested_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS warehouse_documents_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS warehouse_documents_approved_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_to_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_to_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_movement_type_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_from_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_from_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_document_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_code_scan_history DROP CONSTRAINT IF EXISTS warehouse_code_scan_history_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_code_scan_history DROP CONSTRAINT IF EXISTS warehouse_code_scan_history_scanned_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_code_scan_history DROP CONSTRAINT IF EXISTS warehouse_code_scan_history_document_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_roles DROP CONSTRAINT IF EXISTS user_roles_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_org_units DROP CONSTRAINT IF EXISTS user_org_units_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_org_units DROP CONSTRAINT IF EXISTS user_org_units_org_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.user_mfa DROP CONSTRAINT IF EXISTS user_mfa_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.task_comments DROP CONSTRAINT IF EXISTS task_comments_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.task_comments DROP CONSTRAINT IF EXISTS task_comments_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.task_audit_logs DROP CONSTRAINT IF EXISTS task_audit_logs_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.task_audit_logs DROP CONSTRAINT IF EXISTS task_audit_logs_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.storage_units DROP CONSTRAINT IF EXISTS storage_units_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.storage_units DROP CONSTRAINT IF EXISTS storage_units_current_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.storage_locations DROP CONSTRAINT IF EXISTS storage_locations_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_permission_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_org_units DROP CONSTRAINT IF EXISTS role_org_units_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.role_org_units DROP CONSTRAINT IF EXISTS role_org_units_org_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.rbac_user_permission_versions DROP CONSTRAINT IF EXISTS rbac_user_permission_versions_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.rbac_audit_logs DROP CONSTRAINT IF EXISTS rbac_audit_logs_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.racks DROP CONSTRAINT IF EXISTS racks_storage_location_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_supplier_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_order_items DROP CONSTRAINT IF EXISTS purchase_order_items_purchase_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.purchase_order_items DROP CONSTRAINT IF EXISTS purchase_order_items_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_started_by_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_cost_center_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_assigned_to_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_assigned_by_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_approval_request_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_items DROP CONSTRAINT IF EXISTS physical_order_items_verified_by_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_items DROP CONSTRAINT IF EXISTS physical_order_items_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_items DROP CONSTRAINT IF EXISTS physical_order_items_asset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_audit DROP CONSTRAINT IF EXISTS physical_order_audit_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_audit DROP CONSTRAINT IF EXISTS physical_order_audit_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_verified_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_document_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_counted_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_documents DROP CONSTRAINT IF EXISTS physical_inventory_documents_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_documents DROP CONSTRAINT IF EXISTS physical_inventory_documents_verified_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_documents DROP CONSTRAINT IF EXISTS physical_inventory_documents_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_documents DROP CONSTRAINT IF EXISTS physical_inventory_documents_created_by_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS permissions_feature_id_fkey;
ALTER TABLE IF EXISTS ONLY public.password_reset_tokens DROP CONSTRAINT IF EXISTS password_reset_tokens_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.org_units DROP CONSTRAINT IF EXISTS org_units_parent_id_fkey;
ALTER TABLE IF EXISTS ONLY public.mfa_setup_tokens DROP CONSTRAINT IF EXISTS mfa_setup_tokens_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.mfa_challenges DROP CONSTRAINT IF EXISTS mfa_challenges_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.material_batches DROP CONSTRAINT IF EXISTS material_batches_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_to_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_to_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_performed_by_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_movement_type_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_from_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_from_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_warehouse_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_supplier_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_storage_unit_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_storage_location_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_material_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_bin_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.functional_location_masters DROP CONSTRAINT IF EXISTS functional_location_masters_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.profit_center_masters DROP CONSTRAINT IF EXISTS fk_profit_center_masters_cost_center_id;
ALTER TABLE IF EXISTS ONLY public.cost_center_masters DROP CONSTRAINT IF EXISTS fk_cost_center_masters_plant_id;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS fk_approval_tasks_created_by_users;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS fk_approval_tasks_assigned_to_user_id_users;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS fk_approval_tasks_assigned_role_id_roles;
ALTER TABLE IF EXISTS ONLY public.email_template_mappings DROP CONSTRAINT IF EXISTS email_template_mappings_template_id_fkey;
ALTER TABLE IF EXISTS ONLY public.bins DROP CONSTRAINT IF EXISTS bins_storage_location_id_fkey;
ALTER TABLE IF EXISTS ONLY public.auth_policies DROP CONSTRAINT IF EXISTS auth_policies_company_id_fkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_tag_color_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_import_batch_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_asset_category_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_approved_by_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_location_information DROP CONSTRAINT IF EXISTS asset_location_information_plant_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_location_information DROP CONSTRAINT IF EXISTS asset_location_information_asset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_inventory_information DROP CONSTRAINT IF EXISTS asset_inventory_information_asset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_information DROP CONSTRAINT IF EXISTS asset_information_asset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_import_batches DROP CONSTRAINT IF EXISTS asset_import_batches_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_financial_information DROP CONSTRAINT IF EXISTS asset_financial_information_asset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_audit_events DROP CONSTRAINT IF EXISTS asset_audit_events_asset_id_fkey;
ALTER TABLE IF EXISTS ONLY public.asset_audit_events DROP CONSTRAINT IF EXISTS asset_audit_events_actor_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_workflows DROP CONSTRAINT IF EXISTS approval_workflows_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_workflow_mappings DROP CONSTRAINT IF EXISTS approval_workflow_mappings_workflow_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS approval_tasks_step_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS approval_tasks_request_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS approval_tasks_assigned_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_steps DROP CONSTRAINT IF EXISTS approval_steps_workflow_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_steps DROP CONSTRAINT IF EXISTS approval_steps_approver_role_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_requests DROP CONSTRAINT IF EXISTS approval_requests_workflow_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_requests DROP CONSTRAINT IF EXISTS approval_requests_created_by_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_actions DROP CONSTRAINT IF EXISTS approval_actions_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.approval_actions DROP CONSTRAINT IF EXISTS approval_actions_task_id_fkey;
ALTER TABLE IF EXISTS ONLY public.actual_location_masters DROP CONSTRAINT IF EXISTS actual_location_masters_functional_location_id_fkey;
DROP INDEX IF EXISTS public.uq_users_email_not_null;
DROP INDEX IF EXISTS public.uq_approval_workflow_mappings_active_action;
DROP INDEX IF EXISTS public.ix_warehouses_warehouse_code;
DROP INDEX IF EXISTS public.ix_warehouses_plant_id;
DROP INDEX IF EXISTS public.ix_warehouse_tasks_task_type;
DROP INDEX IF EXISTS public.ix_warehouse_tasks_task_no;
DROP INDEX IF EXISTS public.ix_warehouse_tasks_status;
DROP INDEX IF EXISTS public.ix_warehouse_tasks_document_item_id;
DROP INDEX IF EXISTS public.ix_warehouse_tasks_document_id;
DROP INDEX IF EXISTS public.ix_warehouse_task_scans_task_id;
DROP INDEX IF EXISTS public.ix_warehouse_reservations_warehouse_id;
DROP INDEX IF EXISTS public.ix_warehouse_reservations_status;
DROP INDEX IF EXISTS public.ix_warehouse_reservations_reservation_number;
DROP INDEX IF EXISTS public.ix_warehouse_reservations_process_type;
DROP INDEX IF EXISTS public.ix_warehouse_reservations_plant_id;
DROP INDEX IF EXISTS public.ix_warehouse_reservations_external_reference_no;
DROP INDEX IF EXISTS public.ix_warehouse_reservation_items_warehouse_reservation_id;
DROP INDEX IF EXISTS public.ix_warehouse_reservation_items_material_id;
DROP INDEX IF EXISTS public.ix_warehouse_orders_warehouse_id;
DROP INDEX IF EXISTS public.ix_warehouse_orders_status;
DROP INDEX IF EXISTS public.ix_warehouse_orders_process_type;
DROP INDEX IF EXISTS public.ix_warehouse_orders_plant_id;
DROP INDEX IF EXISTS public.ix_warehouse_orders_order_number;
DROP INDEX IF EXISTS public.ix_warehouse_orders_external_reference_no;
DROP INDEX IF EXISTS public.ix_warehouse_order_items_warehouse_order_id;
DROP INDEX IF EXISTS public.ix_warehouse_order_items_material_id;
DROP INDEX IF EXISTS public.ix_warehouse_labels_label_no;
DROP INDEX IF EXISTS public.ix_warehouse_labels_document_item_id;
DROP INDEX IF EXISTS public.ix_warehouse_labels_document_id;
DROP INDEX IF EXISTS public.ix_warehouse_label_events_label_no;
DROP INDEX IF EXISTS public.ix_warehouse_label_events_label_id;
DROP INDEX IF EXISTS public.ix_warehouse_label_events_event_type;
DROP INDEX IF EXISTS public.ix_warehouse_label_events_created_at;
DROP INDEX IF EXISTS public.ix_warehouse_documents_status;
DROP INDEX IF EXISTS public.ix_warehouse_documents_document_type;
DROP INDEX IF EXISTS public.ix_warehouse_documents_document_no;
DROP INDEX IF EXISTS public.ix_warehouse_document_items_storage_unit_id;
DROP INDEX IF EXISTS public.ix_warehouse_document_items_status;
DROP INDEX IF EXISTS public.ix_warehouse_document_items_material_id;
DROP INDEX IF EXISTS public.ix_warehouse_document_items_document_id;
DROP INDEX IF EXISTS public.ix_warehouse_document_items_batch_id;
DROP INDEX IF EXISTS public.ix_warehouse_code_scan_history_task_id;
DROP INDEX IF EXISTS public.ix_warehouse_code_scan_history_scanned_at;
DROP INDEX IF EXISTS public.ix_warehouse_code_scan_history_scan_type;
DROP INDEX IF EXISTS public.ix_warehouse_code_scan_history_process_type;
DROP INDEX IF EXISTS public.ix_warehouse_code_scan_history_document_id;
DROP INDEX IF EXISTS public.ix_users_username;
DROP INDEX IF EXISTS public.ix_users_phone;
DROP INDEX IF EXISTS public.ix_user_sessions_user_id;
DROP INDEX IF EXISTS public.ix_user_org_units_org_unit_id;
DROP INDEX IF EXISTS public.ix_user_mfa_user_id;
DROP INDEX IF EXISTS public.ix_task_comments_user_id;
DROP INDEX IF EXISTS public.ix_task_comments_task_id;
DROP INDEX IF EXISTS public.ix_task_audit_logs_task_id;
DROP INDEX IF EXISTS public.ix_task_audit_logs_actor_user_id;
DROP INDEX IF EXISTS public.ix_tag_color_masters_code;
DROP INDEX IF EXISTS public.ix_suppliers_supplier_code;
DROP INDEX IF EXISTS public.ix_storage_units_warehouse_id;
DROP INDEX IF EXISTS public.ix_storage_units_su_no;
DROP INDEX IF EXISTS public.ix_storage_units_current_bin_id;
DROP INDEX IF EXISTS public.ix_storage_locations_warehouse_id;
DROP INDEX IF EXISTS public.ix_storage_locations_storage_location_code;
DROP INDEX IF EXISTS public.ix_racks_storage_location_id;
DROP INDEX IF EXISTS public.ix_racks_rack_code;
DROP INDEX IF EXISTS public.ix_purchase_orders_warehouse_id;
DROP INDEX IF EXISTS public.ix_purchase_orders_supplier_id;
DROP INDEX IF EXISTS public.ix_purchase_orders_status;
DROP INDEX IF EXISTS public.ix_purchase_orders_po_number;
DROP INDEX IF EXISTS public.ix_purchase_orders_plant_id;
DROP INDEX IF EXISTS public.ix_purchase_order_items_purchase_order_id;
DROP INDEX IF EXISTS public.ix_purchase_order_items_material_id;
DROP INDEX IF EXISTS public.ix_profit_center_masters_cost_center_id;
DROP INDEX IF EXISTS public.ix_physical_orders_status;
DROP INDEX IF EXISTS public.ix_physical_orders_plant_id;
DROP INDEX IF EXISTS public.ix_physical_orders_created_by;
DROP INDEX IF EXISTS public.ix_physical_orders_assigned_to;
DROP INDEX IF EXISTS public.ix_physical_order_items_order_id;
DROP INDEX IF EXISTS public.ix_physical_order_items_asset_id;
DROP INDEX IF EXISTS public.ix_physical_order_audit_order_id;
DROP INDEX IF EXISTS public.ix_physical_inventory_items_material_id;
DROP INDEX IF EXISTS public.ix_physical_inventory_items_document_id;
DROP INDEX IF EXISTS public.ix_physical_inventory_items_bin_id;
DROP INDEX IF EXISTS public.ix_physical_inventory_documents_pi_no;
DROP INDEX IF EXISTS public.ix_password_reset_tokens_user_id;
DROP INDEX IF EXISTS public.ix_password_reset_tokens_expires_at;
DROP INDEX IF EXISTS public.ix_movement_types_movement_code;
DROP INDEX IF EXISTS public.ix_mfa_setup_tokens_user_id;
DROP INDEX IF EXISTS public.ix_mfa_challenges_user_id;
DROP INDEX IF EXISTS public.ix_mfa_challenges_expires_at;
DROP INDEX IF EXISTS public.ix_materials_material_code;
DROP INDEX IF EXISTS public.ix_material_batches_material_id;
DROP INDEX IF EXISTS public.ix_inventory_transactions_warehouse_id;
DROP INDEX IF EXISTS public.ix_inventory_transactions_transaction_no;
DROP INDEX IF EXISTS public.ix_inventory_transactions_plant_id;
DROP INDEX IF EXISTS public.ix_inventory_transactions_performed_by;
DROP INDEX IF EXISTS public.ix_inventory_transactions_movement_type_id;
DROP INDEX IF EXISTS public.ix_inventory_transactions_material_id;
DROP INDEX IF EXISTS public.ix_inventory_transactions_batch_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_warehouse_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_supplier_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_storage_unit_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_storage_location_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_plant_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_material_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_bin_id;
DROP INDEX IF EXISTS public.ix_inventory_quants_batch_id;
DROP INDEX IF EXISTS public.ix_functional_location_masters_plant_id;
DROP INDEX IF EXISTS public.ix_email_templates_event_code;
DROP INDEX IF EXISTS public.ix_email_template_mappings_template_id;
DROP INDEX IF EXISTS public.ix_email_template_mappings_event_code;
DROP INDEX IF EXISTS public.ix_email_logs_to_email;
DROP INDEX IF EXISTS public.ix_email_logs_event_code;
DROP INDEX IF EXISTS public.ix_cost_center_masters_plant_id;
DROP INDEX IF EXISTS public.ix_bins_storage_location_id;
DROP INDEX IF EXISTS public.ix_bins_rack_id;
DROP INDEX IF EXISTS public.ix_bins_bin_code;
DROP INDEX IF EXISTS public.ix_auth_policies_company_id;
DROP INDEX IF EXISTS public.ix_audit_logs_created_at;
DROP INDEX IF EXISTS public.ix_audit_logs_actor_user_id;
DROP INDEX IF EXISTS public.ix_asset_master_tag_color_id;
DROP INDEX IF EXISTS public.ix_asset_master_lifecycle_status;
DROP INDEX IF EXISTS public.ix_asset_master_deleted_at;
DROP INDEX IF EXISTS public.ix_asset_master_asset_name;
DROP INDEX IF EXISTS public.ix_asset_master_asset_class;
DROP INDEX IF EXISTS public.ix_asset_master_approval_status;
DROP INDEX IF EXISTS public.ix_asset_location_plant_id;
DROP INDEX IF EXISTS public.ix_asset_financial_cost_center;
DROP INDEX IF EXISTS public.ix_asset_audit_asset_id;
DROP INDEX IF EXISTS public.ix_approval_workflows_entity_type;
DROP INDEX IF EXISTS public.ix_approval_workflow_mappings_workflow_id;
DROP INDEX IF EXISTS public.ix_approval_workflow_mappings_action_code;
DROP INDEX IF EXISTS public.ix_approval_tasks_task_type;
DROP INDEX IF EXISTS public.ix_approval_tasks_step_id;
DROP INDEX IF EXISTS public.ix_approval_tasks_request_id;
DROP INDEX IF EXISTS public.ix_approval_tasks_priority;
DROP INDEX IF EXISTS public.ix_approval_tasks_due_date;
DROP INDEX IF EXISTS public.ix_approval_tasks_assignee_status;
DROP INDEX IF EXISTS public.ix_approval_tasks_assigned_user_id;
DROP INDEX IF EXISTS public.ix_approval_tasks_assigned_role_id;
DROP INDEX IF EXISTS public.ix_approval_steps_workflow_id;
DROP INDEX IF EXISTS public.ix_approval_requests_workflow_id;
DROP INDEX IF EXISTS public.ix_approval_requests_last_resubmitted_at;
DROP INDEX IF EXISTS public.ix_approval_requests_entity_type;
DROP INDEX IF EXISTS public.ix_approval_requests_entity_id;
DROP INDEX IF EXISTS public.ix_approval_actions_user_id;
DROP INDEX IF EXISTS public.ix_approval_actions_task_id;
DROP INDEX IF EXISTS public.ix_actual_location_masters_functional_location_id;
ALTER TABLE IF EXISTS ONLY public.warehouses DROP CONSTRAINT IF EXISTS warehouses_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS warehouse_tasks_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_task_scans DROP CONSTRAINT IF EXISTS warehouse_task_scans_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservations DROP CONSTRAINT IF EXISTS warehouse_reservations_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservation_items DROP CONSTRAINT IF EXISTS warehouse_reservation_items_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_orders DROP CONSTRAINT IF EXISTS warehouse_orders_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_order_items DROP CONSTRAINT IF EXISTS warehouse_order_items_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS warehouse_labels_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_label_events DROP CONSTRAINT IF EXISTS warehouse_label_events_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_drafts DROP CONSTRAINT IF EXISTS warehouse_drafts_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS warehouse_documents_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS warehouse_document_items_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouse_code_scan_history DROP CONSTRAINT IF EXISTS warehouse_code_scan_history_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS user_sessions_pkey;
ALTER TABLE IF EXISTS ONLY public.user_roles DROP CONSTRAINT IF EXISTS user_roles_pkey;
ALTER TABLE IF EXISTS ONLY public.user_org_units DROP CONSTRAINT IF EXISTS user_org_units_pkey;
ALTER TABLE IF EXISTS ONLY public.user_mfa DROP CONSTRAINT IF EXISTS user_mfa_pkey;
ALTER TABLE IF EXISTS ONLY public.warehouses DROP CONSTRAINT IF EXISTS uq_warehouses_warehouse_code;
ALTER TABLE IF EXISTS ONLY public.warehouse_tasks DROP CONSTRAINT IF EXISTS uq_warehouse_tasks_task_no;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservations DROP CONSTRAINT IF EXISTS uq_warehouse_reservations_reservation_number;
ALTER TABLE IF EXISTS ONLY public.warehouse_reservation_items DROP CONSTRAINT IF EXISTS uq_warehouse_reservation_items_line;
ALTER TABLE IF EXISTS ONLY public.warehouse_orders DROP CONSTRAINT IF EXISTS uq_warehouse_orders_order_number;
ALTER TABLE IF EXISTS ONLY public.warehouse_order_items DROP CONSTRAINT IF EXISTS uq_warehouse_order_items_order_line;
ALTER TABLE IF EXISTS ONLY public.warehouse_labels DROP CONSTRAINT IF EXISTS uq_warehouse_labels_label_no;
ALTER TABLE IF EXISTS ONLY public.warehouse_documents DROP CONSTRAINT IF EXISTS uq_warehouse_documents_document_no;
ALTER TABLE IF EXISTS ONLY public.warehouse_document_items DROP CONSTRAINT IF EXISTS uq_warehouse_document_items_document_line;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS uq_users_username;
ALTER TABLE IF EXISTS ONLY public.user_sessions DROP CONSTRAINT IF EXISTS uq_user_sessions_refresh_jti;
ALTER TABLE IF EXISTS ONLY public.user_org_units DROP CONSTRAINT IF EXISTS uq_user_org_units_user_id;
ALTER TABLE IF EXISTS ONLY public.user_mfa DROP CONSTRAINT IF EXISTS uq_user_mfa_user_id;
ALTER TABLE IF EXISTS ONLY public.tag_color_masters DROP CONSTRAINT IF EXISTS uq_tag_color_masters_code;
ALTER TABLE IF EXISTS ONLY public.suppliers DROP CONSTRAINT IF EXISTS uq_suppliers_supplier_code;
ALTER TABLE IF EXISTS ONLY public.storage_units DROP CONSTRAINT IF EXISTS uq_storage_units_su_no;
ALTER TABLE IF EXISTS ONLY public.storage_locations DROP CONSTRAINT IF EXISTS uq_storage_location_wh_code;
ALTER TABLE IF EXISTS ONLY public.settings DROP CONSTRAINT IF EXISTS uq_settings_key;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS uq_roles_name;
ALTER TABLE IF EXISTS ONLY public.racks DROP CONSTRAINT IF EXISTS uq_rack_sl_code;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS uq_purchase_orders_po_number;
ALTER TABLE IF EXISTS ONLY public.purchase_order_items DROP CONSTRAINT IF EXISTS uq_purchase_order_items_order_line;
ALTER TABLE IF EXISTS ONLY public.profit_center_masters DROP CONSTRAINT IF EXISTS uq_profit_center_masters_cc_code;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS uq_physical_orders_order_number;
ALTER TABLE IF EXISTS ONLY public.physical_order_items DROP CONSTRAINT IF EXISTS uq_physical_order_items_order_asset;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_documents DROP CONSTRAINT IF EXISTS uq_physical_inventory_documents_pi_no;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS uq_permissions_feature_action;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS uq_permissions_code;
ALTER TABLE IF EXISTS ONLY public.org_units DROP CONSTRAINT IF EXISTS uq_org_units_type_code;
ALTER TABLE IF EXISTS ONLY public.movement_types DROP CONSTRAINT IF EXISTS uq_movement_types_movement_code;
ALTER TABLE IF EXISTS ONLY public.materials DROP CONSTRAINT IF EXISTS uq_materials_material_code;
ALTER TABLE IF EXISTS ONLY public.material_batches DROP CONSTRAINT IF EXISTS uq_material_batches_material_batch;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS uq_inventory_transactions_transaction_no;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS uq_inventory_quants_grain;
ALTER TABLE IF EXISTS ONLY public.functional_location_masters DROP CONSTRAINT IF EXISTS uq_functional_location_masters_plant_code;
ALTER TABLE IF EXISTS ONLY public.features DROP CONSTRAINT IF EXISTS uq_features_key;
ALTER TABLE IF EXISTS ONLY public.email_templates DROP CONSTRAINT IF EXISTS uq_email_templates_name;
ALTER TABLE IF EXISTS ONLY public.email_template_mappings DROP CONSTRAINT IF EXISTS uq_email_template_mappings_event_code;
ALTER TABLE IF EXISTS ONLY public.cost_center_masters DROP CONSTRAINT IF EXISTS uq_cost_center_masters_plant_code;
ALTER TABLE IF EXISTS ONLY public.auth_policies DROP CONSTRAINT IF EXISTS uq_auth_policies_company_id;
ALTER TABLE IF EXISTS ONLY public.approval_workflows DROP CONSTRAINT IF EXISTS uq_approval_workflows_entity_type_name;
ALTER TABLE IF EXISTS ONLY public.approval_steps DROP CONSTRAINT IF EXISTS uq_approval_steps_workflow_step_order;
ALTER TABLE IF EXISTS ONLY public.approval_requests DROP CONSTRAINT IF EXISTS uq_approval_requests_entity_status;
ALTER TABLE IF EXISTS ONLY public.actual_location_masters DROP CONSTRAINT IF EXISTS uq_actual_location_masters_fl_code;
ALTER TABLE IF EXISTS ONLY public.task_comments DROP CONSTRAINT IF EXISTS task_comments_pkey;
ALTER TABLE IF EXISTS ONLY public.task_audit_logs DROP CONSTRAINT IF EXISTS task_audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.tag_color_masters DROP CONSTRAINT IF EXISTS tag_color_masters_pkey;
ALTER TABLE IF EXISTS ONLY public.suppliers DROP CONSTRAINT IF EXISTS suppliers_pkey;
ALTER TABLE IF EXISTS ONLY public.storage_units DROP CONSTRAINT IF EXISTS storage_units_pkey;
ALTER TABLE IF EXISTS ONLY public.storage_locations DROP CONSTRAINT IF EXISTS storage_locations_pkey;
ALTER TABLE IF EXISTS ONLY public.settings DROP CONSTRAINT IF EXISTS settings_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_pkey;
ALTER TABLE IF EXISTS ONLY public.role_org_units DROP CONSTRAINT IF EXISTS role_org_units_pkey;
ALTER TABLE IF EXISTS ONLY public.rbac_user_permission_versions DROP CONSTRAINT IF EXISTS rbac_user_permission_versions_pkey;
ALTER TABLE IF EXISTS ONLY public.rbac_company_permission_versions DROP CONSTRAINT IF EXISTS rbac_company_permission_versions_pkey;
ALTER TABLE IF EXISTS ONLY public.rbac_audit_logs DROP CONSTRAINT IF EXISTS rbac_audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.racks DROP CONSTRAINT IF EXISTS racks_pkey;
ALTER TABLE IF EXISTS ONLY public.purchase_orders DROP CONSTRAINT IF EXISTS purchase_orders_pkey;
ALTER TABLE IF EXISTS ONLY public.purchase_order_items DROP CONSTRAINT IF EXISTS purchase_order_items_pkey;
ALTER TABLE IF EXISTS ONLY public.profit_center_masters DROP CONSTRAINT IF EXISTS profit_center_masters_pkey;
ALTER TABLE IF EXISTS ONLY public.physical_orders DROP CONSTRAINT IF EXISTS physical_orders_pkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_items DROP CONSTRAINT IF EXISTS physical_order_items_pkey;
ALTER TABLE IF EXISTS ONLY public.physical_order_audit DROP CONSTRAINT IF EXISTS physical_order_audit_pkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_items DROP CONSTRAINT IF EXISTS physical_inventory_items_pkey;
ALTER TABLE IF EXISTS ONLY public.physical_inventory_documents DROP CONSTRAINT IF EXISTS physical_inventory_documents_pkey;
ALTER TABLE IF EXISTS ONLY public.permissions DROP CONSTRAINT IF EXISTS permissions_pkey;
ALTER TABLE IF EXISTS ONLY public.password_reset_tokens DROP CONSTRAINT IF EXISTS password_reset_tokens_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.password_reset_tokens DROP CONSTRAINT IF EXISTS password_reset_tokens_pkey;
ALTER TABLE IF EXISTS ONLY public.org_units DROP CONSTRAINT IF EXISTS org_units_pkey;
ALTER TABLE IF EXISTS ONLY public.movement_types DROP CONSTRAINT IF EXISTS movement_types_pkey;
ALTER TABLE IF EXISTS ONLY public.mfa_setup_tokens DROP CONSTRAINT IF EXISTS mfa_setup_tokens_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.mfa_setup_tokens DROP CONSTRAINT IF EXISTS mfa_setup_tokens_pkey;
ALTER TABLE IF EXISTS ONLY public.mfa_challenges DROP CONSTRAINT IF EXISTS mfa_challenges_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.mfa_challenges DROP CONSTRAINT IF EXISTS mfa_challenges_pkey;
ALTER TABLE IF EXISTS ONLY public.materials DROP CONSTRAINT IF EXISTS materials_pkey;
ALTER TABLE IF EXISTS ONLY public.material_batches DROP CONSTRAINT IF EXISTS material_batches_pkey;
ALTER TABLE IF EXISTS ONLY public.inventory_transactions DROP CONSTRAINT IF EXISTS inventory_transactions_pkey;
ALTER TABLE IF EXISTS ONLY public.inventory_quants DROP CONSTRAINT IF EXISTS inventory_quants_pkey;
ALTER TABLE IF EXISTS ONLY public.functional_location_masters DROP CONSTRAINT IF EXISTS functional_location_masters_pkey;
ALTER TABLE IF EXISTS ONLY public.features DROP CONSTRAINT IF EXISTS features_pkey;
ALTER TABLE IF EXISTS ONLY public.email_templates DROP CONSTRAINT IF EXISTS email_templates_pkey;
ALTER TABLE IF EXISTS ONLY public.email_template_mappings DROP CONSTRAINT IF EXISTS email_template_mappings_pkey;
ALTER TABLE IF EXISTS ONLY public.email_logs DROP CONSTRAINT IF EXISTS email_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.cost_center_masters DROP CONSTRAINT IF EXISTS cost_center_masters_pkey;
ALTER TABLE IF EXISTS ONLY public.bins DROP CONSTRAINT IF EXISTS bins_pkey;
ALTER TABLE IF EXISTS ONLY public.auth_policies DROP CONSTRAINT IF EXISTS auth_policies_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_rfid_code_key;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_master DROP CONSTRAINT IF EXISTS asset_master_asset_code_key;
ALTER TABLE IF EXISTS ONLY public.asset_location_information DROP CONSTRAINT IF EXISTS asset_location_information_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_location_information DROP CONSTRAINT IF EXISTS asset_location_information_asset_id_key;
ALTER TABLE IF EXISTS ONLY public.asset_inventory_information DROP CONSTRAINT IF EXISTS asset_inventory_information_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_inventory_information DROP CONSTRAINT IF EXISTS asset_inventory_information_asset_id_key;
ALTER TABLE IF EXISTS ONLY public.asset_information DROP CONSTRAINT IF EXISTS asset_information_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_information DROP CONSTRAINT IF EXISTS asset_information_asset_id_key;
ALTER TABLE IF EXISTS ONLY public.asset_import_batches DROP CONSTRAINT IF EXISTS asset_import_batches_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_financial_information DROP CONSTRAINT IF EXISTS asset_financial_information_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_financial_information DROP CONSTRAINT IF EXISTS asset_financial_information_asset_id_key;
ALTER TABLE IF EXISTS ONLY public.asset_categories DROP CONSTRAINT IF EXISTS asset_categories_pkey;
ALTER TABLE IF EXISTS ONLY public.asset_categories DROP CONSTRAINT IF EXISTS asset_categories_code_key;
ALTER TABLE IF EXISTS ONLY public.asset_audit_events DROP CONSTRAINT IF EXISTS asset_audit_events_pkey;
ALTER TABLE IF EXISTS ONLY public.approval_workflows DROP CONSTRAINT IF EXISTS approval_workflows_pkey;
ALTER TABLE IF EXISTS ONLY public.approval_workflow_mappings DROP CONSTRAINT IF EXISTS approval_workflow_mappings_pkey;
ALTER TABLE IF EXISTS ONLY public.approval_tasks DROP CONSTRAINT IF EXISTS approval_tasks_pkey;
ALTER TABLE IF EXISTS ONLY public.approval_steps DROP CONSTRAINT IF EXISTS approval_steps_pkey;
ALTER TABLE IF EXISTS ONLY public.approval_requests DROP CONSTRAINT IF EXISTS approval_requests_pkey;
ALTER TABLE IF EXISTS ONLY public.approval_actions DROP CONSTRAINT IF EXISTS approval_actions_pkey;
ALTER TABLE IF EXISTS ONLY public.alembic_version DROP CONSTRAINT IF EXISTS alembic_version_pkc;
ALTER TABLE IF EXISTS ONLY public.actual_location_masters DROP CONSTRAINT IF EXISTS actual_location_masters_pkey;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.user_sessions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.user_org_units ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.user_mfa ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.task_comments ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.task_audit_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.tag_color_masters ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.settings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.roles ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.rbac_company_permission_versions ALTER COLUMN company_id DROP DEFAULT;
ALTER TABLE IF EXISTS public.rbac_audit_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.profit_center_masters ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.physical_orders ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.physical_order_items ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.physical_order_audit ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.permissions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.password_reset_tokens ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.org_units ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.mfa_setup_tokens ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.mfa_challenges ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.functional_location_masters ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.features ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.email_templates ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.email_template_mappings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.email_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.cost_center_masters ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.auth_policies ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.audit_logs ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_master ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_location_information ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_inventory_information ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_information ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_import_batches ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_financial_information ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_categories ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.asset_audit_events ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.approval_workflows ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.approval_workflow_mappings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.approval_tasks ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.approval_steps ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.approval_requests ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.approval_actions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.actual_location_masters ALTER COLUMN id DROP DEFAULT;
DROP TABLE IF EXISTS public.warehouses;
DROP TABLE IF EXISTS public.warehouse_tasks;
DROP TABLE IF EXISTS public.warehouse_task_scans;
DROP TABLE IF EXISTS public.warehouse_reservations;
DROP TABLE IF EXISTS public.warehouse_reservation_items;
DROP TABLE IF EXISTS public.warehouse_orders;
DROP TABLE IF EXISTS public.warehouse_order_items;
DROP TABLE IF EXISTS public.warehouse_labels;
DROP TABLE IF EXISTS public.warehouse_label_events;
DROP TABLE IF EXISTS public.warehouse_drafts;
DROP TABLE IF EXISTS public.warehouse_documents;
DROP TABLE IF EXISTS public.warehouse_document_items;
DROP TABLE IF EXISTS public.warehouse_code_scan_history;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP SEQUENCE IF EXISTS public.user_sessions_id_seq;
DROP TABLE IF EXISTS public.user_sessions;
DROP TABLE IF EXISTS public.user_roles;
DROP SEQUENCE IF EXISTS public.user_org_units_id_seq;
DROP TABLE IF EXISTS public.user_org_units;
DROP SEQUENCE IF EXISTS public.user_mfa_id_seq;
DROP TABLE IF EXISTS public.user_mfa;
DROP SEQUENCE IF EXISTS public.task_comments_id_seq;
DROP TABLE IF EXISTS public.task_comments;
DROP SEQUENCE IF EXISTS public.task_audit_logs_id_seq;
DROP TABLE IF EXISTS public.task_audit_logs;
DROP SEQUENCE IF EXISTS public.tag_color_masters_id_seq;
DROP TABLE IF EXISTS public.tag_color_masters;
DROP TABLE IF EXISTS public.suppliers;
DROP TABLE IF EXISTS public.storage_units;
DROP TABLE IF EXISTS public.storage_locations;
DROP SEQUENCE IF EXISTS public.settings_id_seq;
DROP TABLE IF EXISTS public.settings;
DROP SEQUENCE IF EXISTS public.roles_id_seq;
DROP TABLE IF EXISTS public.roles;
DROP TABLE IF EXISTS public.role_permissions;
DROP TABLE IF EXISTS public.role_org_units;
DROP TABLE IF EXISTS public.rbac_user_permission_versions;
DROP SEQUENCE IF EXISTS public.rbac_company_permission_versions_company_id_seq;
DROP TABLE IF EXISTS public.rbac_company_permission_versions;
DROP SEQUENCE IF EXISTS public.rbac_audit_logs_id_seq;
DROP TABLE IF EXISTS public.rbac_audit_logs;
DROP TABLE IF EXISTS public.racks;
DROP TABLE IF EXISTS public.purchase_orders;
DROP TABLE IF EXISTS public.purchase_order_items;
DROP SEQUENCE IF EXISTS public.profit_center_masters_id_seq;
DROP TABLE IF EXISTS public.profit_center_masters;
DROP SEQUENCE IF EXISTS public.physical_orders_id_seq;
DROP TABLE IF EXISTS public.physical_orders;
DROP SEQUENCE IF EXISTS public.physical_order_items_id_seq;
DROP TABLE IF EXISTS public.physical_order_items;
DROP SEQUENCE IF EXISTS public.physical_order_audit_id_seq;
DROP TABLE IF EXISTS public.physical_order_audit;
DROP TABLE IF EXISTS public.physical_inventory_items;
DROP TABLE IF EXISTS public.physical_inventory_documents;
DROP SEQUENCE IF EXISTS public.permissions_id_seq;
DROP TABLE IF EXISTS public.permissions;
DROP SEQUENCE IF EXISTS public.password_reset_tokens_id_seq;
DROP TABLE IF EXISTS public.password_reset_tokens;
DROP SEQUENCE IF EXISTS public.org_units_id_seq;
DROP TABLE IF EXISTS public.org_units;
DROP TABLE IF EXISTS public.movement_types;
DROP SEQUENCE IF EXISTS public.mfa_setup_tokens_id_seq;
DROP TABLE IF EXISTS public.mfa_setup_tokens;
DROP SEQUENCE IF EXISTS public.mfa_challenges_id_seq;
DROP TABLE IF EXISTS public.mfa_challenges;
DROP TABLE IF EXISTS public.materials;
DROP TABLE IF EXISTS public.material_batches;
DROP TABLE IF EXISTS public.inventory_transactions;
DROP TABLE IF EXISTS public.inventory_quants;
DROP SEQUENCE IF EXISTS public.functional_location_masters_id_seq;
DROP TABLE IF EXISTS public.functional_location_masters;
DROP SEQUENCE IF EXISTS public.features_id_seq;
DROP TABLE IF EXISTS public.features;
DROP SEQUENCE IF EXISTS public.email_templates_id_seq;
DROP TABLE IF EXISTS public.email_templates;
DROP SEQUENCE IF EXISTS public.email_template_mappings_id_seq;
DROP TABLE IF EXISTS public.email_template_mappings;
DROP SEQUENCE IF EXISTS public.email_logs_id_seq;
DROP TABLE IF EXISTS public.email_logs;
DROP SEQUENCE IF EXISTS public.cost_center_masters_id_seq;
DROP TABLE IF EXISTS public.cost_center_masters;
DROP TABLE IF EXISTS public.bins;
DROP SEQUENCE IF EXISTS public.auth_policies_id_seq;
DROP TABLE IF EXISTS public.auth_policies;
DROP SEQUENCE IF EXISTS public.audit_logs_id_seq;
DROP TABLE IF EXISTS public.audit_logs;
DROP SEQUENCE IF EXISTS public.asset_master_id_seq;
DROP TABLE IF EXISTS public.asset_master;
DROP SEQUENCE IF EXISTS public.asset_location_information_id_seq;
DROP TABLE IF EXISTS public.asset_location_information;
DROP SEQUENCE IF EXISTS public.asset_inventory_information_id_seq;
DROP TABLE IF EXISTS public.asset_inventory_information;
DROP SEQUENCE IF EXISTS public.asset_information_id_seq;
DROP TABLE IF EXISTS public.asset_information;
DROP SEQUENCE IF EXISTS public.asset_import_batches_id_seq;
DROP TABLE IF EXISTS public.asset_import_batches;
DROP SEQUENCE IF EXISTS public.asset_financial_information_id_seq;
DROP TABLE IF EXISTS public.asset_financial_information;
DROP SEQUENCE IF EXISTS public.asset_categories_id_seq;
DROP TABLE IF EXISTS public.asset_categories;
DROP SEQUENCE IF EXISTS public.asset_audit_events_id_seq;
DROP TABLE IF EXISTS public.asset_audit_events;
DROP SEQUENCE IF EXISTS public.approval_workflows_id_seq;
DROP TABLE IF EXISTS public.approval_workflows;
DROP SEQUENCE IF EXISTS public.approval_workflow_mappings_id_seq;
DROP TABLE IF EXISTS public.approval_workflow_mappings;
DROP SEQUENCE IF EXISTS public.approval_tasks_id_seq;
DROP TABLE IF EXISTS public.approval_tasks;
DROP SEQUENCE IF EXISTS public.approval_steps_id_seq;
DROP TABLE IF EXISTS public.approval_steps;
DROP SEQUENCE IF EXISTS public.approval_requests_id_seq;
DROP TABLE IF EXISTS public.approval_requests;
DROP SEQUENCE IF EXISTS public.approval_actions_id_seq;
DROP TABLE IF EXISTS public.approval_actions;
DROP TABLE IF EXISTS public.alembic_version;
DROP SEQUENCE IF EXISTS public.actual_location_masters_id_seq;
DROP TABLE IF EXISTS public.actual_location_masters;
-- *not* dropping schema, since initdb creates it
--
-- Name: public; Type: SCHEMA; Schema: -; Owner: postgres
--

-- *not* creating schema, since initdb creates it


ALTER SCHEMA public OWNER TO postgres;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: postgres
--

COMMENT ON SCHEMA public IS '';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: actual_location_masters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.actual_location_masters (
    id integer NOT NULL,
    functional_location_id integer NOT NULL,
    code character varying(64) NOT NULL,
    description character varying(512) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    name character varying(255) NOT NULL
);


ALTER TABLE public.actual_location_masters OWNER TO postgres;

--
-- Name: actual_location_masters_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.actual_location_masters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.actual_location_masters_id_seq OWNER TO postgres;

--
-- Name: actual_location_masters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.actual_location_masters_id_seq OWNED BY public.actual_location_masters.id;


--
-- Name: alembic_version; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.alembic_version (
    version_num character varying(32) NOT NULL
);


ALTER TABLE public.alembic_version OWNER TO postgres;

--
-- Name: approval_actions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.approval_actions (
    id integer NOT NULL,
    task_id integer NOT NULL,
    user_id integer NOT NULL,
    action character varying(16) NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.approval_actions OWNER TO postgres;

--
-- Name: approval_actions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.approval_actions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.approval_actions_id_seq OWNER TO postgres;

--
-- Name: approval_actions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.approval_actions_id_seq OWNED BY public.approval_actions.id;


--
-- Name: approval_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.approval_requests (
    id integer NOT NULL,
    workflow_id integer NOT NULL,
    entity_type character varying(64) NOT NULL,
    entity_id integer NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    current_step integer DEFAULT 1 NOT NULL,
    payload json NOT NULL,
    created_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    last_resubmitted_at timestamp with time zone
);


ALTER TABLE public.approval_requests OWNER TO postgres;

--
-- Name: approval_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.approval_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.approval_requests_id_seq OWNER TO postgres;

--
-- Name: approval_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.approval_requests_id_seq OWNED BY public.approval_requests.id;


--
-- Name: approval_steps; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.approval_steps (
    id integer NOT NULL,
    workflow_id integer NOT NULL,
    step_order integer NOT NULL,
    approver_role_id integer NOT NULL,
    required_approvals integer DEFAULT 1 NOT NULL
);


ALTER TABLE public.approval_steps OWNER TO postgres;

--
-- Name: approval_steps_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.approval_steps_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.approval_steps_id_seq OWNER TO postgres;

--
-- Name: approval_steps_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.approval_steps_id_seq OWNED BY public.approval_steps.id;


--
-- Name: approval_tasks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.approval_tasks (
    id integer NOT NULL,
    request_id integer,
    step_id integer,
    assigned_user_id integer,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    acted_at timestamp with time zone,
    assigned_role_id integer,
    task_type character varying(16) NOT NULL,
    title character varying(255),
    description text,
    entity_type character varying(64),
    entity_id integer,
    form_schema json,
    form_data json,
    priority character varying(16) NOT NULL,
    due_date timestamp with time zone,
    created_by integer,
    assigned_to_user_id integer,
    closed_at timestamp with time zone
);


ALTER TABLE public.approval_tasks OWNER TO postgres;

--
-- Name: approval_tasks_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.approval_tasks_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.approval_tasks_id_seq OWNER TO postgres;

--
-- Name: approval_tasks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.approval_tasks_id_seq OWNED BY public.approval_tasks.id;


--
-- Name: approval_workflow_mappings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.approval_workflow_mappings (
    id integer NOT NULL,
    action_code character varying(128) NOT NULL,
    workflow_id integer NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.approval_workflow_mappings OWNER TO postgres;

--
-- Name: approval_workflow_mappings_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.approval_workflow_mappings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.approval_workflow_mappings_id_seq OWNER TO postgres;

--
-- Name: approval_workflow_mappings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.approval_workflow_mappings_id_seq OWNED BY public.approval_workflow_mappings.id;


--
-- Name: approval_workflows; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.approval_workflows (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    entity_type character varying(64) NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    created_by integer,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.approval_workflows OWNER TO postgres;

--
-- Name: approval_workflows_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.approval_workflows_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.approval_workflows_id_seq OWNER TO postgres;

--
-- Name: approval_workflows_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.approval_workflows_id_seq OWNED BY public.approval_workflows.id;


--
-- Name: asset_audit_events; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_audit_events (
    id integer NOT NULL,
    asset_id integer NOT NULL,
    actor_user_id integer,
    action character varying(64) NOT NULL,
    section character varying(64),
    old_value json,
    new_value json,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.asset_audit_events OWNER TO postgres;

--
-- Name: asset_audit_events_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_audit_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_audit_events_id_seq OWNER TO postgres;

--
-- Name: asset_audit_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_audit_events_id_seq OWNED BY public.asset_audit_events.id;


--
-- Name: asset_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_categories (
    id integer NOT NULL,
    code character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    description text
);


ALTER TABLE public.asset_categories OWNER TO postgres;

--
-- Name: asset_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_categories_id_seq OWNER TO postgres;

--
-- Name: asset_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_categories_id_seq OWNED BY public.asset_categories.id;


--
-- Name: asset_financial_information; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_financial_information (
    id integer NOT NULL,
    asset_id integer NOT NULL,
    cost_center character varying(128),
    profit_center character varying(128),
    cap_date date,
    gross_block numeric(18,2),
    vendor_name character varying(255),
    po_number character varying(128),
    currency character varying(8),
    laboratory character varying(255),
    party_details character varying(512),
    invoice_no character varying(128),
    invoice_date date,
    voucher_no character varying(128),
    voucher_date date,
    grn_no character varying(128),
    grn_date date,
    put_to_use_date date,
    depreciation_rate numeric(8,4),
    life_span character varying(64)
);


ALTER TABLE public.asset_financial_information OWNER TO postgres;

--
-- Name: asset_financial_information_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_financial_information_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_financial_information_id_seq OWNER TO postgres;

--
-- Name: asset_financial_information_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_financial_information_id_seq OWNED BY public.asset_financial_information.id;


--
-- Name: asset_import_batches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_import_batches (
    id integer NOT NULL,
    filename character varying(512),
    total_rows integer DEFAULT 0 NOT NULL,
    valid_rows integer DEFAULT 0 NOT NULL,
    error_rows integer DEFAULT 0 NOT NULL,
    status character varying(32) DEFAULT 'draft'::character varying NOT NULL,
    created_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.asset_import_batches OWNER TO postgres;

--
-- Name: asset_import_batches_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_import_batches_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_import_batches_id_seq OWNER TO postgres;

--
-- Name: asset_import_batches_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_import_batches_id_seq OWNED BY public.asset_import_batches.id;


--
-- Name: asset_information; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_information (
    id integer NOT NULL,
    asset_id integer NOT NULL,
    inventory_no character varying(128),
    asset_description text,
    engineering_description text,
    qa_description text,
    is_local_finance_user boolean,
    asset_allocation character varying(255),
    pm_equipment_id character varying(128)
);


ALTER TABLE public.asset_information OWNER TO postgres;

--
-- Name: asset_information_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_information_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_information_id_seq OWNER TO postgres;

--
-- Name: asset_information_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_information_id_seq OWNED BY public.asset_information.id;


--
-- Name: asset_inventory_information; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_inventory_information (
    id integer NOT NULL,
    asset_id integer NOT NULL,
    inventory_count integer,
    physical_count integer,
    last_verification_date date,
    verification_status character varying(64),
    verification_remarks text
);


ALTER TABLE public.asset_inventory_information OWNER TO postgres;

--
-- Name: asset_inventory_information_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_inventory_information_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_inventory_information_id_seq OWNER TO postgres;

--
-- Name: asset_inventory_information_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_inventory_information_id_seq OWNED BY public.asset_inventory_information.id;


--
-- Name: asset_location_information; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_location_information (
    id integer NOT NULL,
    asset_id integer NOT NULL,
    plant_id integer,
    functional_location character varying(255),
    actual_location character varying(255),
    building character varying(128),
    floor character varying(64),
    room character varying(64),
    zone character varying(64),
    sub_location character varying(255)
);


ALTER TABLE public.asset_location_information OWNER TO postgres;

--
-- Name: asset_location_information_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_location_information_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_location_information_id_seq OWNER TO postgres;

--
-- Name: asset_location_information_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_location_information_id_seq OWNED BY public.asset_location_information.id;


--
-- Name: asset_master; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.asset_master (
    id integer NOT NULL,
    asset_name character varying(255) NOT NULL,
    asset_code character varying(128) NOT NULL,
    rfid_code character varying(128),
    serial_no character varying(128),
    asset_category_id integer,
    lifecycle_status character varying(32) DEFAULT 'draft'::character varying NOT NULL,
    approval_status character varying(32) DEFAULT 'not_required'::character varying NOT NULL,
    ownership_type character varying(64),
    source_type character varying(16) DEFAULT 'manual'::character varying NOT NULL,
    import_batch_id integer,
    created_by integer,
    approved_by integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    asset_class character varying(128),
    asset_type character varying(128),
    tag_color_id integer
);


ALTER TABLE public.asset_master OWNER TO postgres;

--
-- Name: asset_master_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.asset_master_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.asset_master_id_seq OWNER TO postgres;

--
-- Name: asset_master_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.asset_master_id_seq OWNED BY public.asset_master.id;


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.audit_logs (
    id integer NOT NULL,
    actor_user_id integer,
    action character varying(16) NOT NULL,
    path character varying(2048) NOT NULL,
    status_code integer,
    client_ip character varying(45),
    user_agent character varying(512),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.audit_logs OWNER TO postgres;

--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.audit_logs_id_seq OWNER TO postgres;

--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: auth_policies; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.auth_policies (
    id integer NOT NULL,
    company_id integer NOT NULL,
    password_enabled boolean DEFAULT true NOT NULL,
    mfa_enabled boolean DEFAULT false NOT NULL,
    captcha_enabled boolean DEFAULT false NOT NULL,
    mfa_enforced boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.auth_policies OWNER TO postgres;

--
-- Name: auth_policies_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.auth_policies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.auth_policies_id_seq OWNER TO postgres;

--
-- Name: auth_policies_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.auth_policies_id_seq OWNED BY public.auth_policies.id;


--
-- Name: bins; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.bins (
    id uuid NOT NULL,
    bin_code character varying(64) NOT NULL,
    bin_name character varying(255) NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    rack_id uuid,
    storage_location_id uuid NOT NULL
);


ALTER TABLE public.bins OWNER TO postgres;

--
-- Name: cost_center_masters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cost_center_masters (
    id integer NOT NULL,
    code character varying(64) NOT NULL,
    description character varying(512) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    plant_id integer NOT NULL,
    name character varying(255) NOT NULL
);


ALTER TABLE public.cost_center_masters OWNER TO postgres;

--
-- Name: cost_center_masters_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.cost_center_masters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.cost_center_masters_id_seq OWNER TO postgres;

--
-- Name: cost_center_masters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.cost_center_masters_id_seq OWNED BY public.cost_center_masters.id;


--
-- Name: email_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.email_logs (
    id integer NOT NULL,
    event_code character varying(64) NOT NULL,
    to_email character varying(255) NOT NULL,
    subject text NOT NULL,
    body text NOT NULL,
    status character varying(16) NOT NULL,
    error_message text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.email_logs OWNER TO postgres;

--
-- Name: email_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.email_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.email_logs_id_seq OWNER TO postgres;

--
-- Name: email_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.email_logs_id_seq OWNED BY public.email_logs.id;


--
-- Name: email_template_mappings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.email_template_mappings (
    id integer NOT NULL,
    event_code character varying(64) NOT NULL,
    template_id integer NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.email_template_mappings OWNER TO postgres;

--
-- Name: email_template_mappings_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.email_template_mappings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.email_template_mappings_id_seq OWNER TO postgres;

--
-- Name: email_template_mappings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.email_template_mappings_id_seq OWNED BY public.email_template_mappings.id;


--
-- Name: email_templates; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.email_templates (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    event_code character varying(64) NOT NULL,
    subject text NOT NULL,
    body_html text NOT NULL,
    body_text text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.email_templates OWNER TO postgres;

--
-- Name: email_templates_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.email_templates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.email_templates_id_seq OWNER TO postgres;

--
-- Name: email_templates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.email_templates_id_seq OWNED BY public.email_templates.id;


--
-- Name: features; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.features (
    id integer NOT NULL,
    key character varying(100) NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.features OWNER TO postgres;

--
-- Name: features_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.features_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.features_id_seq OWNER TO postgres;

--
-- Name: features_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.features_id_seq OWNED BY public.features.id;


--
-- Name: functional_location_masters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.functional_location_masters (
    id integer NOT NULL,
    plant_id integer NOT NULL,
    code character varying(64) NOT NULL,
    description character varying(512) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    name character varying(255) NOT NULL
);


ALTER TABLE public.functional_location_masters OWNER TO postgres;

--
-- Name: functional_location_masters_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.functional_location_masters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.functional_location_masters_id_seq OWNER TO postgres;

--
-- Name: functional_location_masters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.functional_location_masters_id_seq OWNED BY public.functional_location_masters.id;


--
-- Name: inventory_quants; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.inventory_quants (
    id uuid NOT NULL,
    plant_id integer NOT NULL,
    warehouse_id uuid NOT NULL,
    storage_location_id uuid NOT NULL,
    bin_id uuid,
    material_id uuid NOT NULL,
    batch_id uuid,
    storage_unit_id uuid,
    supplier_id uuid,
    stock_category character varying(32),
    special_stock_indicator character varying(16),
    available_qty numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    allocated_qty numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    blocked_qty numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    uom character varying(32) NOT NULL,
    last_inventory_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.inventory_quants OWNER TO postgres;

--
-- Name: inventory_transactions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.inventory_transactions (
    id uuid NOT NULL,
    transaction_no character varying(64) NOT NULL,
    movement_type_id uuid,
    transaction_type character varying(32) NOT NULL,
    reference_document_type character varying(32),
    reference_document_no character varying(64),
    reference_item_no character varying(32),
    plant_id integer NOT NULL,
    warehouse_id uuid NOT NULL,
    from_bin_id uuid,
    to_bin_id uuid,
    from_storage_unit_id uuid,
    to_storage_unit_id uuid,
    material_id uuid NOT NULL,
    batch_id uuid,
    quantity numeric(18,3) NOT NULL,
    uom character varying(32) NOT NULL,
    posting_date timestamp with time zone DEFAULT now() NOT NULL,
    performed_by integer,
    status character varying(32) DEFAULT 'POSTED'::character varying NOT NULL,
    remarks text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.inventory_transactions OWNER TO postgres;

--
-- Name: material_batches; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.material_batches (
    id uuid NOT NULL,
    material_id uuid NOT NULL,
    batch_code character varying(64) NOT NULL,
    vendor_batch_code character varying(64),
    manufacturing_date date,
    expiry_date date,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.material_batches OWNER TO postgres;

--
-- Name: materials; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.materials (
    id uuid NOT NULL,
    material_code character varying(64) NOT NULL,
    material_name character varying(255) NOT NULL,
    material_description text,
    base_uom character varying(32) NOT NULL,
    material_group character varying(64),
    is_batch_managed boolean DEFAULT false NOT NULL,
    is_serial_managed boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.materials OWNER TO postgres;

--
-- Name: mfa_challenges; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.mfa_challenges (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.mfa_challenges OWNER TO postgres;

--
-- Name: mfa_challenges_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.mfa_challenges_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.mfa_challenges_id_seq OWNER TO postgres;

--
-- Name: mfa_challenges_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.mfa_challenges_id_seq OWNED BY public.mfa_challenges.id;


--
-- Name: mfa_setup_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.mfa_setup_tokens (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.mfa_setup_tokens OWNER TO postgres;

--
-- Name: mfa_setup_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.mfa_setup_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.mfa_setup_tokens_id_seq OWNER TO postgres;

--
-- Name: mfa_setup_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.mfa_setup_tokens_id_seq OWNED BY public.mfa_setup_tokens.id;


--
-- Name: movement_types; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.movement_types (
    id uuid NOT NULL,
    movement_code character varying(16) NOT NULL,
    movement_name character varying(255) NOT NULL,
    direction character varying(16) NOT NULL,
    reference_type character varying(32),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.movement_types OWNER TO postgres;

--
-- Name: org_units; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.org_units (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    type character varying(32) NOT NULL,
    parent_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    code character varying(64) NOT NULL
);


ALTER TABLE public.org_units OWNER TO postgres;

--
-- Name: org_units_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.org_units_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.org_units_id_seq OWNER TO postgres;

--
-- Name: org_units_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.org_units_id_seq OWNED BY public.org_units.id;


--
-- Name: password_reset_tokens; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.password_reset_tokens (
    id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.password_reset_tokens OWNER TO postgres;

--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.password_reset_tokens_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.password_reset_tokens_id_seq OWNER TO postgres;

--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.password_reset_tokens_id_seq OWNED BY public.password_reset_tokens.id;


--
-- Name: permissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.permissions (
    id integer NOT NULL,
    feature_id integer NOT NULL,
    action character varying(32) NOT NULL,
    code character varying(255) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.permissions OWNER TO postgres;

--
-- Name: permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.permissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permissions_id_seq OWNER TO postgres;

--
-- Name: permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.permissions_id_seq OWNED BY public.permissions.id;


--
-- Name: physical_inventory_documents; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.physical_inventory_documents (
    id uuid NOT NULL,
    pi_no character varying(64) NOT NULL,
    plant_id integer NOT NULL,
    warehouse_id uuid NOT NULL,
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    freeze_book_qty boolean DEFAULT true NOT NULL,
    count_due_date date,
    created_by_user_id integer,
    verified_by_user_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.physical_inventory_documents OWNER TO postgres;

--
-- Name: physical_inventory_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.physical_inventory_items (
    id uuid NOT NULL,
    document_id uuid NOT NULL,
    bin_id uuid NOT NULL,
    material_id uuid NOT NULL,
    batch_id uuid,
    storage_unit_id uuid,
    book_qty numeric(18,3) NOT NULL,
    counted_qty numeric(18,3),
    variance_qty numeric(18,3),
    uom character varying(32) NOT NULL,
    count_status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    counted_by_user_id integer,
    counted_at timestamp with time zone,
    verified_by_user_id integer,
    verified_at timestamp with time zone,
    remarks text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.physical_inventory_items OWNER TO postgres;

--
-- Name: physical_order_audit; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.physical_order_audit (
    id integer NOT NULL,
    order_id integer NOT NULL,
    action character varying(64) NOT NULL,
    actor_user_id integer,
    old_value json,
    new_value json,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.physical_order_audit OWNER TO postgres;

--
-- Name: physical_order_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.physical_order_audit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.physical_order_audit_id_seq OWNER TO postgres;

--
-- Name: physical_order_audit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.physical_order_audit_id_seq OWNED BY public.physical_order_audit.id;


--
-- Name: physical_order_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.physical_order_items (
    id integer NOT NULL,
    order_id integer NOT NULL,
    asset_id integer NOT NULL,
    verification_status character varying(32) DEFAULT 'pending'::character varying NOT NULL,
    rejection_reason text,
    scan_time timestamp with time zone,
    verified_by integer,
    remarks text
);


ALTER TABLE public.physical_order_items OWNER TO postgres;

--
-- Name: physical_order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.physical_order_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.physical_order_items_id_seq OWNER TO postgres;

--
-- Name: physical_order_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.physical_order_items_id_seq OWNED BY public.physical_order_items.id;


--
-- Name: physical_orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.physical_orders (
    id integer NOT NULL,
    order_number character varying(64) NOT NULL,
    plant_id integer NOT NULL,
    cost_center_id integer NOT NULL,
    created_by integer,
    assigned_to integer,
    assigned_by integer,
    assigned_at timestamp with time zone,
    started_by integer,
    status character varying(32) DEFAULT 'draft'::character varying NOT NULL,
    remarks text,
    approval_request_id integer,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    reset_verification_asset_ids json,
    closed_at timestamp with time zone
);


ALTER TABLE public.physical_orders OWNER TO postgres;

--
-- Name: physical_orders_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.physical_orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.physical_orders_id_seq OWNER TO postgres;

--
-- Name: physical_orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.physical_orders_id_seq OWNED BY public.physical_orders.id;


--
-- Name: profit_center_masters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.profit_center_masters (
    id integer NOT NULL,
    code character varying(64) NOT NULL,
    description character varying(512) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cost_center_id integer NOT NULL,
    name character varying(255) NOT NULL
);


ALTER TABLE public.profit_center_masters OWNER TO postgres;

--
-- Name: profit_center_masters_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.profit_center_masters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.profit_center_masters_id_seq OWNER TO postgres;

--
-- Name: profit_center_masters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.profit_center_masters_id_seq OWNED BY public.profit_center_masters.id;


--
-- Name: purchase_order_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.purchase_order_items (
    id uuid NOT NULL,
    purchase_order_id uuid NOT NULL,
    line_no integer NOT NULL,
    material_id uuid NOT NULL,
    quantity numeric(18,3) NOT NULL,
    received_quantity numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    open_quantity numeric(18,3) NOT NULL,
    uom character varying(32) NOT NULL,
    item_text text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.purchase_order_items OWNER TO postgres;

--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.purchase_orders (
    id uuid NOT NULL,
    po_number character varying(64) NOT NULL,
    po_date date NOT NULL,
    plant_id integer NOT NULL,
    warehouse_id uuid,
    supplier_id uuid NOT NULL,
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    remarks text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.purchase_orders OWNER TO postgres;

--
-- Name: racks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.racks (
    id uuid NOT NULL,
    rack_code character varying(64) NOT NULL,
    rack_name character varying(255) NOT NULL,
    description text,
    storage_location_id uuid NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.racks OWNER TO postgres;

--
-- Name: rbac_audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.rbac_audit_logs (
    id integer NOT NULL,
    actor_user_id integer,
    target_type character varying(32) NOT NULL,
    target_id integer NOT NULL,
    action character varying(32) NOT NULL,
    old_value json,
    new_value json,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.rbac_audit_logs OWNER TO postgres;

--
-- Name: rbac_audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.rbac_audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.rbac_audit_logs_id_seq OWNER TO postgres;

--
-- Name: rbac_audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.rbac_audit_logs_id_seq OWNED BY public.rbac_audit_logs.id;


--
-- Name: rbac_company_permission_versions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.rbac_company_permission_versions (
    company_id integer NOT NULL,
    version integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.rbac_company_permission_versions OWNER TO postgres;

--
-- Name: rbac_company_permission_versions_company_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.rbac_company_permission_versions_company_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.rbac_company_permission_versions_company_id_seq OWNER TO postgres;

--
-- Name: rbac_company_permission_versions_company_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.rbac_company_permission_versions_company_id_seq OWNED BY public.rbac_company_permission_versions.company_id;


--
-- Name: rbac_user_permission_versions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.rbac_user_permission_versions (
    user_id integer NOT NULL,
    version integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.rbac_user_permission_versions OWNER TO postgres;

--
-- Name: role_org_units; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.role_org_units (
    role_id integer NOT NULL,
    org_unit_id integer NOT NULL
);


ALTER TABLE public.role_org_units OWNER TO postgres;

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.role_permissions (
    role_id integer NOT NULL,
    permission_id integer NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO postgres;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    name character varying(128) NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.roles OWNER TO postgres;

--
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.roles_id_seq OWNER TO postgres;

--
-- Name: roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


--
-- Name: settings; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.settings (
    id integer NOT NULL,
    key character varying(255) NOT NULL,
    value text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.settings OWNER TO postgres;

--
-- Name: settings_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.settings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.settings_id_seq OWNER TO postgres;

--
-- Name: settings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.settings_id_seq OWNED BY public.settings.id;


--
-- Name: storage_locations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.storage_locations (
    id uuid NOT NULL,
    storage_location_code character varying(64) NOT NULL,
    storage_location_name character varying(255) NOT NULL,
    description text,
    warehouse_id uuid NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.storage_locations OWNER TO postgres;

--
-- Name: storage_units; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.storage_units (
    id uuid NOT NULL,
    su_no character varying(64) NOT NULL,
    storage_unit_type character varying(32),
    warehouse_id uuid,
    current_bin_id uuid,
    status character varying(32) DEFAULT 'CREATED'::character varying NOT NULL,
    is_locked boolean DEFAULT false NOT NULL,
    last_inventory_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.storage_units OWNER TO postgres;

--
-- Name: suppliers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.suppliers (
    id uuid NOT NULL,
    supplier_code character varying(64) NOT NULL,
    supplier_name character varying(255) NOT NULL,
    supplier_display character varying(320),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.suppliers OWNER TO postgres;

--
-- Name: tag_color_masters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tag_color_masters (
    id integer NOT NULL,
    code character varying(64) NOT NULL,
    name character varying(255) NOT NULL,
    color_hex character varying(16),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.tag_color_masters OWNER TO postgres;

--
-- Name: tag_color_masters_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.tag_color_masters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.tag_color_masters_id_seq OWNER TO postgres;

--
-- Name: tag_color_masters_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.tag_color_masters_id_seq OWNED BY public.tag_color_masters.id;


--
-- Name: task_audit_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.task_audit_logs (
    id integer NOT NULL,
    task_id integer NOT NULL,
    action character varying(32) NOT NULL,
    actor_user_id integer,
    old_value json,
    new_value json,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.task_audit_logs OWNER TO postgres;

--
-- Name: task_audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.task_audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.task_audit_logs_id_seq OWNER TO postgres;

--
-- Name: task_audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.task_audit_logs_id_seq OWNED BY public.task_audit_logs.id;


--
-- Name: task_comments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.task_comments (
    id integer NOT NULL,
    task_id integer NOT NULL,
    user_id integer NOT NULL,
    comment text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.task_comments OWNER TO postgres;

--
-- Name: task_comments_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.task_comments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.task_comments_id_seq OWNER TO postgres;

--
-- Name: task_comments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.task_comments_id_seq OWNED BY public.task_comments.id;


--
-- Name: user_mfa; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_mfa (
    id integer NOT NULL,
    user_id integer NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    secret_encrypted text DEFAULT ''::text NOT NULL,
    setup_completed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.user_mfa OWNER TO postgres;

--
-- Name: user_mfa_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.user_mfa_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.user_mfa_id_seq OWNER TO postgres;

--
-- Name: user_mfa_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.user_mfa_id_seq OWNED BY public.user_mfa.id;


--
-- Name: user_org_units; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_org_units (
    id integer NOT NULL,
    user_id integer NOT NULL,
    org_unit_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.user_org_units OWNER TO postgres;

--
-- Name: user_org_units_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.user_org_units_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.user_org_units_id_seq OWNER TO postgres;

--
-- Name: user_org_units_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.user_org_units_id_seq OWNED BY public.user_org_units.id;


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_roles (
    user_id integer NOT NULL,
    role_id integer NOT NULL
);


ALTER TABLE public.user_roles OWNER TO postgres;

--
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_sessions (
    id integer NOT NULL,
    user_id integer NOT NULL,
    refresh_jti character varying(36) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_activity_at timestamp with time zone
);


ALTER TABLE public.user_sessions OWNER TO postgres;

--
-- Name: user_sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.user_sessions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.user_sessions_id_seq OWNER TO postgres;

--
-- Name: user_sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.user_sessions_id_seq OWNED BY public.user_sessions.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    email character varying(255),
    hashed_password character varying(255) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_superuser boolean DEFAULT false NOT NULL,
    password_changed_at timestamp with time zone NOT NULL,
    full_name character varying(255) NOT NULL,
    phone character varying(32),
    is_active boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    username character varying(64) NOT NULL
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: warehouse_code_scan_history; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_code_scan_history (
    id uuid NOT NULL,
    process_type character varying(32) NOT NULL,
    scan_type character varying(32) NOT NULL,
    scan_value text NOT NULL,
    parsed_type character varying(32),
    parsed_code character varying(255),
    matched_entity_type character varying(64),
    matched_entity_id character varying(64),
    matched_entity_code character varying(255),
    is_valid boolean NOT NULL,
    message text,
    task_id uuid,
    document_id uuid,
    context_json json,
    scanned_at timestamp with time zone DEFAULT now() NOT NULL,
    scanned_by_user_id integer
);


ALTER TABLE public.warehouse_code_scan_history OWNER TO postgres;

--
-- Name: warehouse_document_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_document_items (
    id uuid NOT NULL,
    document_id uuid NOT NULL,
    line_no integer NOT NULL,
    material_id uuid NOT NULL,
    batch_id uuid,
    storage_unit_id uuid,
    from_bin_id uuid,
    to_bin_id uuid,
    from_plant_id integer,
    to_plant_id integer,
    quantity numeric(18,3) NOT NULL,
    open_quantity numeric(18,3),
    processed_quantity numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    uom character varying(32) NOT NULL,
    movement_type_id uuid,
    external_item_ref character varying(64),
    item_text text,
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    meta_json json,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_document_items OWNER TO postgres;

--
-- Name: warehouse_documents; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_documents (
    id uuid NOT NULL,
    document_no character varying(64) NOT NULL,
    document_type character varying(32) NOT NULL,
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    plant_id integer NOT NULL,
    warehouse_id uuid,
    source_system character varying(32) DEFAULT 'INTERNAL'::character varying NOT NULL,
    external_reference_no character varying(64),
    posting_date date,
    document_date date,
    supplier_id uuid,
    requested_by_user_id integer,
    approved_by_user_id integer,
    remarks text,
    meta_json json,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_documents OWNER TO postgres;

--
-- Name: warehouse_drafts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_drafts (
    id uuid NOT NULL,
    transaction_type character varying(32) NOT NULL,
    status character varying(32) DEFAULT 'DRAFT'::character varying NOT NULL,
    gr_number character varying(64),
    material_code character varying(64),
    batch_code character varying(64),
    serial_number character varying(255),
    quantity numeric(12,3),
    source_bin_code character varying(64),
    destination_bin_code character varying(64),
    source_storage_location_code character varying(64),
    destination_storage_location_code character varying(64),
    user_id integer NOT NULL,
    warehouse_id uuid,
    current_step character varying(64),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_drafts OWNER TO postgres;

--
-- Name: warehouse_label_events; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_label_events (
    id uuid NOT NULL,
    label_id uuid,
    label_no character varying(64),
    event_type character varying(32) NOT NULL,
    label_technology character varying(32),
    print_format character varying(32),
    printer_name character varying(255),
    reprint_policy character varying(64),
    reason text,
    barcode_value text,
    qr_value text,
    details_json json,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by_user_id integer
);


ALTER TABLE public.warehouse_label_events OWNER TO postgres;

--
-- Name: warehouse_labels; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_labels (
    id uuid NOT NULL,
    label_no character varying(64) NOT NULL,
    document_id uuid,
    document_item_id uuid,
    storage_unit_id uuid,
    material_id uuid NOT NULL,
    batch_id uuid,
    quantity numeric(18,3) NOT NULL,
    uom character varying(32) NOT NULL,
    print_count integer DEFAULT 0 NOT NULL,
    last_printed_at timestamp with time zone,
    last_printed_by_user_id integer,
    last_reprint_reason text,
    status character varying(32) DEFAULT 'ACTIVE'::character varying NOT NULL,
    qr_payload json,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_labels OWNER TO postgres;

--
-- Name: warehouse_order_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_order_items (
    id uuid NOT NULL,
    warehouse_order_id uuid NOT NULL,
    line_no integer NOT NULL,
    material_id uuid NOT NULL,
    quantity numeric(18,3) NOT NULL,
    issued_quantity numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    returned_quantity numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    open_quantity numeric(18,3) NOT NULL,
    uom character varying(32) NOT NULL,
    item_text text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_order_items OWNER TO postgres;

--
-- Name: warehouse_orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_orders (
    id uuid NOT NULL,
    order_number character varying(64) NOT NULL,
    order_date date NOT NULL,
    plant_id integer NOT NULL,
    warehouse_id uuid,
    external_reference_no character varying(128),
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    source_system character varying(32) DEFAULT 'MANUAL'::character varying NOT NULL,
    remarks text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    process_type character varying(16) DEFAULT 'ISSUE'::character varying NOT NULL
);


ALTER TABLE public.warehouse_orders OWNER TO postgres;

--
-- Name: warehouse_reservation_items; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_reservation_items (
    id uuid NOT NULL,
    warehouse_reservation_id uuid NOT NULL,
    line_no integer NOT NULL,
    material_id uuid NOT NULL,
    quantity numeric(18,3) NOT NULL,
    issued_quantity numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    returned_quantity numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    open_quantity numeric(18,3) NOT NULL,
    uom character varying(32) NOT NULL,
    item_text text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_reservation_items OWNER TO postgres;

--
-- Name: warehouse_reservations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_reservations (
    id uuid NOT NULL,
    reservation_number character varying(64) NOT NULL,
    reservation_date date NOT NULL,
    plant_id integer NOT NULL,
    warehouse_id uuid,
    external_reference_no character varying(128),
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    source_system character varying(32) DEFAULT 'MANUAL'::character varying NOT NULL,
    remarks text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    process_type character varying(16) DEFAULT 'ISSUE'::character varying NOT NULL
);


ALTER TABLE public.warehouse_reservations OWNER TO postgres;

--
-- Name: warehouse_task_scans; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_task_scans (
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    scan_type character varying(32) NOT NULL,
    scan_value character varying(255) NOT NULL,
    is_valid boolean NOT NULL,
    message text,
    scanned_at timestamp with time zone DEFAULT now() NOT NULL,
    scanned_by_user_id integer
);


ALTER TABLE public.warehouse_task_scans OWNER TO postgres;

--
-- Name: warehouse_tasks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouse_tasks (
    id uuid NOT NULL,
    task_no character varying(64) NOT NULL,
    task_type character varying(32) NOT NULL,
    status character varying(32) DEFAULT 'OPEN'::character varying NOT NULL,
    document_id uuid,
    document_item_id uuid,
    warehouse_id uuid,
    from_bin_id uuid,
    to_bin_id uuid,
    material_id uuid,
    batch_id uuid,
    storage_unit_id uuid,
    planned_qty numeric(18,3) NOT NULL,
    confirmed_qty numeric(18,3) DEFAULT '0'::numeric NOT NULL,
    uom character varying(32) NOT NULL,
    assigned_to_user_id integer,
    priority character varying(16) DEFAULT 'MEDIUM'::character varying NOT NULL,
    due_at timestamp with time zone,
    confirmed_at timestamp with time zone,
    confirmed_by_user_id integer,
    exception_code character varying(32),
    exception_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.warehouse_tasks OWNER TO postgres;

--
-- Name: warehouses; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.warehouses (
    id uuid NOT NULL,
    warehouse_code character varying(64) NOT NULL,
    warehouse_name character varying(255) NOT NULL,
    description text,
    plant_id integer NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.warehouses OWNER TO postgres;

--
-- Name: actual_location_masters id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.actual_location_masters ALTER COLUMN id SET DEFAULT nextval('public.actual_location_masters_id_seq'::regclass);


--
-- Name: approval_actions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_actions ALTER COLUMN id SET DEFAULT nextval('public.approval_actions_id_seq'::regclass);


--
-- Name: approval_requests id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_requests ALTER COLUMN id SET DEFAULT nextval('public.approval_requests_id_seq'::regclass);


--
-- Name: approval_steps id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_steps ALTER COLUMN id SET DEFAULT nextval('public.approval_steps_id_seq'::regclass);


--
-- Name: approval_tasks id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks ALTER COLUMN id SET DEFAULT nextval('public.approval_tasks_id_seq'::regclass);


--
-- Name: approval_workflow_mappings id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflow_mappings ALTER COLUMN id SET DEFAULT nextval('public.approval_workflow_mappings_id_seq'::regclass);


--
-- Name: approval_workflows id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflows ALTER COLUMN id SET DEFAULT nextval('public.approval_workflows_id_seq'::regclass);


--
-- Name: asset_audit_events id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_audit_events ALTER COLUMN id SET DEFAULT nextval('public.asset_audit_events_id_seq'::regclass);


--
-- Name: asset_categories id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_categories ALTER COLUMN id SET DEFAULT nextval('public.asset_categories_id_seq'::regclass);


--
-- Name: asset_financial_information id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_financial_information ALTER COLUMN id SET DEFAULT nextval('public.asset_financial_information_id_seq'::regclass);


--
-- Name: asset_import_batches id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_import_batches ALTER COLUMN id SET DEFAULT nextval('public.asset_import_batches_id_seq'::regclass);


--
-- Name: asset_information id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_information ALTER COLUMN id SET DEFAULT nextval('public.asset_information_id_seq'::regclass);


--
-- Name: asset_inventory_information id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_inventory_information ALTER COLUMN id SET DEFAULT nextval('public.asset_inventory_information_id_seq'::regclass);


--
-- Name: asset_location_information id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_location_information ALTER COLUMN id SET DEFAULT nextval('public.asset_location_information_id_seq'::regclass);


--
-- Name: asset_master id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master ALTER COLUMN id SET DEFAULT nextval('public.asset_master_id_seq'::regclass);


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: auth_policies id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_policies ALTER COLUMN id SET DEFAULT nextval('public.auth_policies_id_seq'::regclass);


--
-- Name: cost_center_masters id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cost_center_masters ALTER COLUMN id SET DEFAULT nextval('public.cost_center_masters_id_seq'::regclass);


--
-- Name: email_logs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_logs ALTER COLUMN id SET DEFAULT nextval('public.email_logs_id_seq'::regclass);


--
-- Name: email_template_mappings id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_template_mappings ALTER COLUMN id SET DEFAULT nextval('public.email_template_mappings_id_seq'::regclass);


--
-- Name: email_templates id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_templates ALTER COLUMN id SET DEFAULT nextval('public.email_templates_id_seq'::regclass);


--
-- Name: features id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.features ALTER COLUMN id SET DEFAULT nextval('public.features_id_seq'::regclass);


--
-- Name: functional_location_masters id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.functional_location_masters ALTER COLUMN id SET DEFAULT nextval('public.functional_location_masters_id_seq'::regclass);


--
-- Name: mfa_challenges id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_challenges ALTER COLUMN id SET DEFAULT nextval('public.mfa_challenges_id_seq'::regclass);


--
-- Name: mfa_setup_tokens id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_setup_tokens ALTER COLUMN id SET DEFAULT nextval('public.mfa_setup_tokens_id_seq'::regclass);


--
-- Name: org_units id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.org_units ALTER COLUMN id SET DEFAULT nextval('public.org_units_id_seq'::regclass);


--
-- Name: password_reset_tokens id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_tokens ALTER COLUMN id SET DEFAULT nextval('public.password_reset_tokens_id_seq'::regclass);


--
-- Name: permissions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.permissions ALTER COLUMN id SET DEFAULT nextval('public.permissions_id_seq'::regclass);


--
-- Name: physical_order_audit id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_audit ALTER COLUMN id SET DEFAULT nextval('public.physical_order_audit_id_seq'::regclass);


--
-- Name: physical_order_items id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_items ALTER COLUMN id SET DEFAULT nextval('public.physical_order_items_id_seq'::regclass);


--
-- Name: physical_orders id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders ALTER COLUMN id SET DEFAULT nextval('public.physical_orders_id_seq'::regclass);


--
-- Name: profit_center_masters id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profit_center_masters ALTER COLUMN id SET DEFAULT nextval('public.profit_center_masters_id_seq'::regclass);


--
-- Name: rbac_audit_logs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_audit_logs ALTER COLUMN id SET DEFAULT nextval('public.rbac_audit_logs_id_seq'::regclass);


--
-- Name: rbac_company_permission_versions company_id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_company_permission_versions ALTER COLUMN company_id SET DEFAULT nextval('public.rbac_company_permission_versions_company_id_seq'::regclass);


--
-- Name: roles id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


--
-- Name: settings id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.settings ALTER COLUMN id SET DEFAULT nextval('public.settings_id_seq'::regclass);


--
-- Name: tag_color_masters id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tag_color_masters ALTER COLUMN id SET DEFAULT nextval('public.tag_color_masters_id_seq'::regclass);


--
-- Name: task_audit_logs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_audit_logs ALTER COLUMN id SET DEFAULT nextval('public.task_audit_logs_id_seq'::regclass);


--
-- Name: task_comments id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_comments ALTER COLUMN id SET DEFAULT nextval('public.task_comments_id_seq'::regclass);


--
-- Name: user_mfa id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_mfa ALTER COLUMN id SET DEFAULT nextval('public.user_mfa_id_seq'::regclass);


--
-- Name: user_org_units id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_org_units ALTER COLUMN id SET DEFAULT nextval('public.user_org_units_id_seq'::regclass);


--
-- Name: user_sessions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_sessions ALTER COLUMN id SET DEFAULT nextval('public.user_sessions_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: actual_location_masters; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: alembic_version; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.alembic_version VALUES ('059_rack_master');


--
-- Data for Name: approval_actions; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: approval_requests; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: approval_steps; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: approval_tasks; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: approval_workflow_mappings; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: approval_workflows; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_audit_events; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_categories; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.asset_categories VALUES (1, 'EQUIPMENT', 'Equipment', true, '2026-07-14 19:01:35.920556+05:30', NULL);
INSERT INTO public.asset_categories VALUES (2, 'IT', 'IT Assets', true, '2026-07-14 19:01:35.920556+05:30', NULL);
INSERT INTO public.asset_categories VALUES (3, 'FACILITY', 'Facility', true, '2026-07-14 19:01:35.920556+05:30', NULL);
INSERT INTO public.asset_categories VALUES (4, 'VEHICLE', 'Vehicle', true, '2026-07-14 19:01:35.920556+05:30', NULL);
INSERT INTO public.asset_categories VALUES (5, 'OTHER', 'Other', true, '2026-07-14 19:01:35.920556+05:30', NULL);


--
-- Data for Name: asset_financial_information; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_import_batches; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_information; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_inventory_information; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_location_information; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: asset_master; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.audit_logs VALUES (1, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 16:40:53.819639+05:30');
INSERT INTO public.audit_logs VALUES (2, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 16:41:26.524327+05:30');
INSERT INTO public.audit_logs VALUES (3, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 16:42:59.584371+05:30');
INSERT INTO public.audit_logs VALUES (4, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 16:45:15.46057+05:30');
INSERT INTO public.audit_logs VALUES (5, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 16:52:03.531858+05:30');
INSERT INTO public.audit_logs VALUES (6, 1, 'POST', '/api/admin/org-units', 201, '127.0.0.1', 'python-requests/2.34.2', '2026-07-15 17:21:51.340549+05:30');
INSERT INTO public.audit_logs VALUES (7, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 17:24:15.581975+05:30');
INSERT INTO public.audit_logs VALUES (8, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-15 17:39:44.506792+05:30');
INSERT INTO public.audit_logs VALUES (9, 1, 'PATCH', '/admin/roles/3', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '2026-07-17 15:04:04.25296+05:30');
INSERT INTO public.audit_logs VALUES (10, 1, 'PUT', '/admin/settings/warehouse-codes', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '2026-07-17 18:02:13.122173+05:30');
INSERT INTO public.audit_logs VALUES (11, 1, 'PUT', '/admin/settings/warehouse-codes', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '2026-07-17 18:02:28.420247+05:30');
INSERT INTO public.audit_logs VALUES (12, 1, 'PUT', '/admin/settings/password-policy', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '2026-07-17 18:03:16.814639+05:30');
INSERT INTO public.audit_logs VALUES (13, 1, 'POST', '/admin/permissions/sync', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36', '2026-07-17 18:05:27.202065+05:30');
INSERT INTO public.audit_logs VALUES (14, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 12:42:42.4594+05:30');
INSERT INTO public.audit_logs VALUES (15, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 12:46:18.270834+05:30');
INSERT INTO public.audit_logs VALUES (16, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 12:47:24.298814+05:30');
INSERT INTO public.audit_logs VALUES (17, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 12:49:55.009065+05:30');
INSERT INTO public.audit_logs VALUES (18, NULL, 'POST', '/admin/storage-locations', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 14:29:14.661848+05:30');
INSERT INTO public.audit_logs VALUES (19, 1, 'POST', '/admin/storage-locations', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 14:30:28.23568+05:30');
INSERT INTO public.audit_logs VALUES (20, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 14:31:03.269204+05:30');
INSERT INTO public.audit_logs VALUES (21, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 14:31:42.187393+05:30');
INSERT INTO public.audit_logs VALUES (22, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 14:32:30.277628+05:30');
INSERT INTO public.audit_logs VALUES (23, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-22 14:33:36.994269+05:30');
INSERT INTO public.audit_logs VALUES (24, 1, 'DELETE', '/admin/org-units/12', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:35:44.355439+05:30');
INSERT INTO public.audit_logs VALUES (25, 1, 'DELETE', '/admin/org-units/12', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:35:47.501065+05:30');
INSERT INTO public.audit_logs VALUES (26, 1, 'DELETE', '/admin/org-units/12', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:35:53.862798+05:30');
INSERT INTO public.audit_logs VALUES (27, 1, 'DELETE', '/admin/org-units/12', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:36:10.897895+05:30');
INSERT INTO public.audit_logs VALUES (28, 1, 'DELETE', '/admin/org-units/12', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:36:31.914966+05:30');
INSERT INTO public.audit_logs VALUES (29, 1, 'DELETE', '/admin/org-units/6', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:38:49.704548+05:30');
INSERT INTO public.audit_logs VALUES (30, 1, 'DELETE', '/admin/org-units/2', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:38:55.015141+05:30');
INSERT INTO public.audit_logs VALUES (31, 1, 'DELETE', '/admin/org-units/6', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:39:25.503371+05:30');
INSERT INTO public.audit_logs VALUES (32, 1, 'DELETE', '/admin/org-units/6', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:39:45.616925+05:30');
INSERT INTO public.audit_logs VALUES (33, 1, 'DELETE', '/admin/org-units/8', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:40:24.041877+05:30');
INSERT INTO public.audit_logs VALUES (34, 1, 'DELETE', '/admin/org-units/3', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:41:00.674616+05:30');
INSERT INTO public.audit_logs VALUES (35, 1, 'DELETE', '/admin/org-units/3', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:41:10.748013+05:30');
INSERT INTO public.audit_logs VALUES (36, 1, 'DELETE', '/admin/org-units/5', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:41:15.179627+05:30');
INSERT INTO public.audit_logs VALUES (37, 1, 'DELETE', '/api/admin/org-units/3', 404, '127.0.0.1', 'python-requests/2.34.2', '2026-07-23 11:43:09.551703+05:30');
INSERT INTO public.audit_logs VALUES (38, 1, 'DELETE', '/api/admin/org-units/550e8400-e29b-41d4-a716-446655440000', 422, '127.0.0.1', 'python-requests/2.34.2', '2026-07-23 11:49:59.69357+05:30');
INSERT INTO public.audit_logs VALUES (39, 1, 'DELETE', '/api/admin/warehouses/3', 422, '127.0.0.1', 'python-requests/2.34.2', '2026-07-23 11:50:05.002455+05:30');
INSERT INTO public.audit_logs VALUES (40, 1, 'DELETE', '/api/admin/warehouses/12345678901234567890123456789012', 404, '127.0.0.1', 'python-requests/2.34.2', '2026-07-23 11:50:09.674678+05:30');
INSERT INTO public.audit_logs VALUES (41, 1, 'DELETE', '/api/admin/warehouses/1234567890123456789012345678901z', 422, '127.0.0.1', 'python-requests/2.34.2', '2026-07-23 11:50:23.112478+05:30');
INSERT INTO public.audit_logs VALUES (42, 1, 'DELETE', '/admin/org-units/4', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:52:17.906477+05:30');
INSERT INTO public.audit_logs VALUES (43, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:52:26.771146+05:30');
INSERT INTO public.audit_logs VALUES (44, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:52:34.787331+05:30');
INSERT INTO public.audit_logs VALUES (45, 1, 'PATCH', '/admin/users/1', 422, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:53:35.295279+05:30');
INSERT INTO public.audit_logs VALUES (46, 1, 'PATCH', '/admin/users/1', 400, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 11:54:12.08016+05:30');
INSERT INTO public.audit_logs VALUES (47, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:54:27.534695+05:30');
INSERT INTO public.audit_logs VALUES (48, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:56:43.552434+05:30');
INSERT INTO public.audit_logs VALUES (49, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:56:59.005258+05:30');
INSERT INTO public.audit_logs VALUES (50, 1, 'PATCH', '/admin/roles/3', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:57:39.998517+05:30');
INSERT INTO public.audit_logs VALUES (51, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:57:48.873618+05:30');
INSERT INTO public.audit_logs VALUES (52, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:57:53.567626+05:30');
INSERT INTO public.audit_logs VALUES (53, 1, 'PATCH', '/admin/roles/1', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:58:21.646704+05:30');
INSERT INTO public.audit_logs VALUES (54, 1, 'PATCH', '/admin/roles/2', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:58:32.550336+05:30');
INSERT INTO public.audit_logs VALUES (55, 1, 'PATCH', '/admin/roles/2', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:58:39.238141+05:30');
INSERT INTO public.audit_logs VALUES (56, 1, 'PATCH', '/admin/roles/2', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:58:39.953068+05:30');
INSERT INTO public.audit_logs VALUES (57, 1, 'PATCH', '/admin/roles/2', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:58:46.656565+05:30');
INSERT INTO public.audit_logs VALUES (58, 1, 'PATCH', '/admin/roles/2', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:59:41.183314+05:30');
INSERT INTO public.audit_logs VALUES (59, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 11:59:51.99015+05:30');
INSERT INTO public.audit_logs VALUES (60, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:00:38.387067+05:30');
INSERT INTO public.audit_logs VALUES (61, 1, 'DELETE', '/admin/org-units/9', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:02:09.477468+05:30');
INSERT INTO public.audit_logs VALUES (62, 1, 'DELETE', '/admin/org-units/9', 404, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:02:17.651279+05:30');
INSERT INTO public.audit_logs VALUES (63, 1, 'DELETE', '/admin/org-units/10', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:03:58.835743+05:30');
INSERT INTO public.audit_logs VALUES (64, 1, 'DELETE', '/admin/org-units/11', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:04:05.097726+05:30');
INSERT INTO public.audit_logs VALUES (65, 1, 'DELETE', '/admin/org-units/15', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:04:12.044515+05:30');
INSERT INTO public.audit_logs VALUES (66, 1, 'DELETE', '/admin/org-units/7', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:05:44.385961+05:30');
INSERT INTO public.audit_logs VALUES (67, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:05:53.702961+05:30');
INSERT INTO public.audit_logs VALUES (68, 1, 'DELETE', '/admin/org-units/14', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:05:59.549957+05:30');
INSERT INTO public.audit_logs VALUES (69, 1, 'PATCH', '/admin/roles/3', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:06:16.287313+05:30');
INSERT INTO public.audit_logs VALUES (70, 1, 'PATCH', '/admin/roles/2', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:06:24.207217+05:30');
INSERT INTO public.audit_logs VALUES (71, 1, 'PATCH', '/admin/roles/1', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:06:29.168684+05:30');
INSERT INTO public.audit_logs VALUES (72, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:06:45.691597+05:30');
INSERT INTO public.audit_logs VALUES (73, 1, 'PATCH', '/admin/users/1', 422, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:09:16.713527+05:30');
INSERT INTO public.audit_logs VALUES (74, 1, 'PATCH', '/admin/users/1', 400, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:09:39.180868+05:30');
INSERT INTO public.audit_logs VALUES (75, 1, 'PATCH', '/admin/storage-locations/3d2b6147-b176-4aff-bcd9-6e6ed83a62c5', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:12:25.576807+05:30');
INSERT INTO public.audit_logs VALUES (76, 1, 'PATCH', '/admin/storage-locations/2b4c31cd-c419-41e2-a450-c7d80075f6b9', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:13:14.799235+05:30');
INSERT INTO public.audit_logs VALUES (77, 1, 'PATCH', '/admin/bins/a63fd57a-cc42-4b34-9008-34709390c4ee', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:20:57.800592+05:30');
INSERT INTO public.audit_logs VALUES (78, 1, 'PATCH', '/admin/bins/6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-23 12:21:45.994846+05:30');
INSERT INTO public.audit_logs VALUES (79, NULL, 'POST', '/admin/bins', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 16:48:14.773348+05:30');
INSERT INTO public.audit_logs VALUES (80, NULL, 'POST', '/admin/users/2/resend-welcome', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-23 17:37:14.637175+05:30');
INSERT INTO public.audit_logs VALUES (81, 1, 'PATCH', '/admin/users/1', 422, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-27 12:43:47.42543+05:30');
INSERT INTO public.audit_logs VALUES (82, 1, 'PATCH', '/admin/users/1', 422, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-07-27 12:44:21.465616+05:30');
INSERT INTO public.audit_logs VALUES (83, 1, 'POST', '/admin/permissions/sync', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-27 12:51:01.350259+05:30');
INSERT INTO public.audit_logs VALUES (84, NULL, 'PATCH', '/admin/users/4', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:14:45.255124+05:30');
INSERT INTO public.audit_logs VALUES (85, 1, 'PATCH', '/admin/users/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:15:15.630751+05:30');
INSERT INTO public.audit_logs VALUES (86, 1, 'PATCH', '/admin/users/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:17:16.07098+05:30');
INSERT INTO public.audit_logs VALUES (87, 1, 'POST', '/admin/users', 409, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:18:06.522647+05:30');
INSERT INTO public.audit_logs VALUES (88, 1, 'POST', '/admin/users', 409, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:18:12.262983+05:30');
INSERT INTO public.audit_logs VALUES (89, 1, 'POST', '/admin/users', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:18:23.184923+05:30');
INSERT INTO public.audit_logs VALUES (90, 1, 'PATCH', '/admin/users/5', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:20:45.188518+05:30');
INSERT INTO public.audit_logs VALUES (91, 1, 'PATCH', '/admin/users/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 04:21:57.727365+05:30');
INSERT INTO public.audit_logs VALUES (92, 2, 'POST', '/admin/org-units', 201, 'testclient', 'testclient', '2026-07-31 12:40:35.18425+05:30');
INSERT INTO public.audit_logs VALUES (93, 4, 'POST', '/admin/org-units', 201, 'testclient', 'testclient', '2026-07-31 12:45:05.576852+05:30');
INSERT INTO public.audit_logs VALUES (94, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 12:51:01.554435+05:30');
INSERT INTO public.audit_logs VALUES (95, NULL, 'POST', '/admin/org-units', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 13:26:35.445308+05:30');
INSERT INTO public.audit_logs VALUES (96, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 13:27:14.959748+05:30');
INSERT INTO public.audit_logs VALUES (97, 1, 'POST', '/admin/users', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 13:38:04.443519+05:30');
INSERT INTO public.audit_logs VALUES (98, 1, 'PATCH', '/admin/users/6', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 13:38:34.152052+05:30');
INSERT INTO public.audit_logs VALUES (99, 1, 'POST', '/admin/roles', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 13:48:10.944818+05:30');
INSERT INTO public.audit_logs VALUES (100, 2, 'POST', '/admin/warehouses', 422, 'testclient', 'testclient', '2026-07-31 15:24:15.583618+05:30');
INSERT INTO public.audit_logs VALUES (101, 2, 'POST', '/admin/warehouses', 201, 'testclient', 'testclient', '2026-07-31 15:25:05.813801+05:30');
INSERT INTO public.audit_logs VALUES (102, 2, 'POST', '/admin/warehouses', 201, 'testclient', 'testclient', '2026-07-31 15:32:06.781838+05:30');
INSERT INTO public.audit_logs VALUES (103, 1, 'POST', '/admin/warehouses', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 15:36:40.214811+05:30');
INSERT INTO public.audit_logs VALUES (104, 1, 'POST', '/admin/storage-locations', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 15:37:06.113206+05:30');
INSERT INTO public.audit_logs VALUES (105, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 15:37:52.340446+05:30');
INSERT INTO public.audit_logs VALUES (106, NULL, 'PATCH', '/admin/users/6', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 16:22:50.45537+05:30');
INSERT INTO public.audit_logs VALUES (107, 1, 'PATCH', '/admin/users/6', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 16:23:19.920357+05:30');
INSERT INTO public.audit_logs VALUES (108, 1, 'PATCH', '/admin/roles/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 16:32:46.223658+05:30');
INSERT INTO public.audit_logs VALUES (109, 1, 'PATCH', '/admin/roles/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 16:36:00.09046+05:30');
INSERT INTO public.audit_logs VALUES (110, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 16:56:59.247519+05:30');
INSERT INTO public.audit_logs VALUES (111, 1, 'PATCH', '/admin/roles/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-07-31 17:00:28.324954+05:30');
INSERT INTO public.audit_logs VALUES (112, 1, 'POST', '/admin/permissions/sync', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', '2026-08-03 12:10:52.660276+05:30');
INSERT INTO public.audit_logs VALUES (113, 1, 'DELETE', '/admin/org-units/21', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 14:17:03.197218+05:30');
INSERT INTO public.audit_logs VALUES (114, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:41:40.82432+05:30');
INSERT INTO public.audit_logs VALUES (115, 1, 'DELETE', '/admin/org-units/20', 409, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:41:52.92456+05:30');
INSERT INTO public.audit_logs VALUES (116, 1, 'DELETE', '/admin/org-units/19', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:42:02.637053+05:30');
INSERT INTO public.audit_logs VALUES (117, 1, 'DELETE', '/admin/org-units/18', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:42:07.213571+05:30');
INSERT INTO public.audit_logs VALUES (118, 1, 'DELETE', '/admin/org-units/17', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:42:10.845452+05:30');
INSERT INTO public.audit_logs VALUES (119, 1, 'DELETE', '/admin/org-units/16', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:43:47.275394+05:30');
INSERT INTO public.audit_logs VALUES (120, 1, 'DELETE', '/admin/org-units/20', 409, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:43:52.539164+05:30');
INSERT INTO public.audit_logs VALUES (121, 1, 'DELETE', '/admin/org-units/1', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:44:01.283646+05:30');
INSERT INTO public.audit_logs VALUES (122, 1, 'PATCH', '/admin/roles/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:44:21.855159+05:30');
INSERT INTO public.audit_logs VALUES (123, 1, 'DELETE', '/admin/org-units/20', 409, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:45:21.372578+05:30');
INSERT INTO public.audit_logs VALUES (124, 1, 'PATCH', '/admin/users/1', 400, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:47:16.590342+05:30');
INSERT INTO public.audit_logs VALUES (125, 1, 'PATCH', '/admin/users/1', 400, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:47:22.409591+05:30');
INSERT INTO public.audit_logs VALUES (126, 1, 'PATCH', '/admin/users/1', 400, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:47:28.803072+05:30');
INSERT INTO public.audit_logs VALUES (127, 1, 'PATCH', '/admin/users/1', 400, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:47:37.969419+05:30');
INSERT INTO public.audit_logs VALUES (128, 1, 'PATCH', '/admin/roles/2', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:50:55.931448+05:30');
INSERT INTO public.audit_logs VALUES (129, 1, 'PATCH', '/admin/users/1', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:51:42.073872+05:30');
INSERT INTO public.audit_logs VALUES (130, 1, 'PATCH', '/admin/users/5', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:52:16.51165+05:30');
INSERT INTO public.audit_logs VALUES (131, 1, 'PATCH', '/admin/users/4', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:52:27.363036+05:30');
INSERT INTO public.audit_logs VALUES (132, 1, 'DELETE', '/admin/org-units/20', 409, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:52:43.247861+05:30');
INSERT INTO public.audit_logs VALUES (133, 1, 'PATCH', '/admin/roles/3', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:53:21.045628+05:30');
INSERT INTO public.audit_logs VALUES (134, 1, 'PATCH', '/admin/roles/2', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:53:28.254241+05:30');
INSERT INTO public.audit_logs VALUES (135, 1, 'PATCH', '/admin/roles/1', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-03 17:53:33.039617+05:30');
INSERT INTO public.audit_logs VALUES (136, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:46:25.699013+05:30');
INSERT INTO public.audit_logs VALUES (137, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:50:19.790249+05:30');
INSERT INTO public.audit_logs VALUES (138, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:51:09.951416+05:30');
INSERT INTO public.audit_logs VALUES (139, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:51:58.504664+05:30');
INSERT INTO public.audit_logs VALUES (140, 1, 'DELETE', '/admin/bins/4e39016c-f70a-4885-93ad-97832c9b7e6d', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:53:17.142389+05:30');
INSERT INTO public.audit_logs VALUES (141, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:55:20.259144+05:30');
INSERT INTO public.audit_logs VALUES (142, 1, 'POST', '/admin/bins', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 14:56:13.829966+05:30');
INSERT INTO public.audit_logs VALUES (143, NULL, 'PUT', '/admin/settings/warehouse-codes', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 15:11:59.781405+05:30');
INSERT INTO public.audit_logs VALUES (144, 1, 'PUT', '/admin/settings/warehouse-codes', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 15:12:27.050274+05:30');
INSERT INTO public.audit_logs VALUES (145, NULL, 'PUT', '/admin/settings/warehouse-codes', 401, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 15:51:54.921095+05:30');
INSERT INTO public.audit_logs VALUES (146, 1, 'PUT', '/admin/settings/warehouse-codes', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 15:52:14.394851+05:30');
INSERT INTO public.audit_logs VALUES (147, 1, 'PUT', '/admin/settings/warehouse-codes', 200, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15', '2026-08-05 15:53:16.514891+05:30');
INSERT INTO public.audit_logs VALUES (148, 1, 'POST', '/admin/org-units', 201, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-06 13:12:55.468036+05:30');
INSERT INTO public.audit_logs VALUES (149, 1, 'DELETE', '/admin/org-units/22', 204, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-06 15:44:08.510569+05:30');
INSERT INTO public.audit_logs VALUES (150, 1, 'DELETE', '/admin/org-units/13', 403, '127.0.0.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36', '2026-08-06 15:44:12.981794+05:30');


--
-- Data for Name: auth_policies; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: bins; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.bins VALUES ('77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', 'SHUBHBIN', 'HHEHEHE', true, '2026-07-22 12:42:42.438054+05:30', '2026-07-22 12:42:42.438054+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');
INSERT INTO public.bins VALUES ('4b39e2d5-b44f-43df-b34b-c0557a175ffe', 'BIN-123332', 'BIN-G', 'BMM', true, '2026-07-22 14:33:36.987578+05:30', '2026-07-22 14:33:36.987578+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('125b60c3-cff0-4103-8fe8-88f03e0fa809', 'BIN-123321', 'BIN-ABC', 'ok', true, '2026-08-05 14:46:25.662678+05:30', '2026-08-05 14:46:25.662678+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');
INSERT INTO public.bins VALUES ('b4c31f6e-7147-4218-a16c-a5c6b1c9683c', 'BIN-12233', 'BIN-AD', 'ok', true, '2026-08-05 14:50:19.780549+05:30', '2026-08-05 14:50:19.780549+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');
INSERT INTO public.bins VALUES ('0f64bfcf-b941-4ff5-930d-97e7ab2998e1', 'BIN11233', 'BIN-QA', 'ok', true, '2026-08-05 14:51:58.496458+05:30', '2026-08-05 14:51:58.496458+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'BIN-223344-22', 'shubham', 'shubham', true, '2026-07-22 12:47:24.288528+05:30', '2026-07-22 12:47:24.288528+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');
INSERT INTO public.bins VALUES ('df2060a2-d7d2-4b4c-8709-70fe98d73aaa', 'HUB-00001', 'KKHUB', 'KK', true, '2026-07-22 12:49:54.993602+05:30', '2026-07-22 12:49:54.993602+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');
INSERT INTO public.bins VALUES ('5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', 'BIN-1224444', 'BIN-DO', 'BONE', true, '2026-07-22 14:32:30.26887+05:30', '2026-07-22 14:32:30.26887+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('a63fd57a-cc42-4b34-9008-34709390c4ee', '1122BI', 'sss', 'sss', true, '2026-07-22 12:46:18.256618+05:30', '2026-07-23 12:20:57.782715+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');
INSERT INTO public.bins VALUES ('86e63ee3-32fe-45f2-8fde-7c51cb55cfec', 'BIN-12344', 'BIN-AC', 'ok', true, '2026-08-05 14:51:09.94013+05:30', '2026-08-05 14:51:09.94013+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('ab5daca4-745d-4dc3-9294-078aac559464', 'BIN-C2-1-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.077541+05:30', '2026-07-15 17:44:20.077541+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('b9f5cedd-54a9-4b9a-888a-ff5ac4eb34a4', 'BIN-C2-1-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.079363+05:30', '2026-07-15 17:44:20.079363+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('ddb3ab24-fd3a-4de2-a44e-74588c28d3eb', 'BIN-C2-1-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.080434+05:30', '2026-07-15 17:44:20.080434+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('929e2f02-5df1-4f64-8117-6e95a976e87f', 'BIN-C2-1-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.081444+05:30', '2026-07-15 17:44:20.081444+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('7541da9f-7bc7-4243-ae33-366949987693', 'BIN-C2-1-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.0827+05:30', '2026-07-15 17:44:20.0827+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('9f547d09-6146-4936-8157-34980caf6758', 'BIN-C2-2-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.084779+05:30', '2026-07-15 17:44:20.084779+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('a24c7929-082c-4c4b-931a-0e7aed0a166e', 'BIN-C2-2-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.085785+05:30', '2026-07-15 17:44:20.085785+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('856b3f61-5ce0-4682-9d96-955f41173420', 'BIN-C2-2-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.086882+05:30', '2026-07-15 17:44:20.086882+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('d22cb58b-250a-4859-bcb1-320cad483f1a', 'BIN-C2-2-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.087993+05:30', '2026-07-15 17:44:20.087993+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('cc32d79f-37d7-4384-8aec-0df5effd1d7a', 'BIN-C2-2-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.089078+05:30', '2026-07-15 17:44:20.089078+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('511c82e0-befc-4fe2-b385-2d7154c669b3', 'BIN-C2-3-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.091167+05:30', '2026-07-15 17:44:20.091167+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('e2dc1cf6-195c-45f8-b2b6-0df1c9f5de7b', 'BIN-C2-3-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.092204+05:30', '2026-07-15 17:44:20.092204+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('a2e5b794-f100-4c67-be3e-c561a643aa90', 'BIN-C2-3-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.093166+05:30', '2026-07-15 17:44:20.093166+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('a52c310d-f026-4ef6-bff9-a7213fa3be04', 'BIN-C2-3-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.094163+05:30', '2026-07-15 17:44:20.094163+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('ded6bcb7-a591-4854-b891-c34caa412d1d', 'BIN-C2-3-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.095172+05:30', '2026-07-15 17:44:20.095172+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('ec9e726d-0232-448a-a32c-77f662aeb76f', 'BIN-BLK-01', 'Bulk Slot 1', NULL, true, '2026-07-15 17:44:44.481224+05:30', '2026-07-15 17:44:44.481224+05:30', NULL, '3d2b6147-b176-4aff-bcd9-6e6ed83a62c5');
INSERT INTO public.bins VALUES ('9baa4d39-b1ab-4452-a6ea-3af02d82e273', 'BIN-BULK-01', 'Bulk Floor 1', NULL, true, '2026-07-15 18:26:50.258126+05:30', '2026-07-15 18:26:50.258126+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', 'NAME', '12233', true, '2026-07-22 14:31:03.25812+05:30', '2026-07-22 14:31:03.25812+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', 'BIN-A1-1-01', 'Slot 1', NULL, true, '2026-07-15 16:33:26.23787+05:30', '2026-07-23 12:21:45.981613+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('2c9baf33-5443-424a-9c30-b52c7fd78da1', 'BIN-111222', 'BIN-GO', 'ok', true, '2026-08-05 14:55:20.249802+05:30', '2026-08-05 14:55:20.249802+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('778edcb2-46a6-4239-a32a-88bb6855d824', 'BIN-A1-1-02', 'Slot 2', NULL, true, '2026-07-15 16:33:26.255266+05:30', '2026-07-15 16:33:26.255266+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('440da423-7d36-46e6-93ff-bb36400443d6', 'BIN-A1-2-01', 'Slot 1', NULL, true, '2026-07-15 16:33:26.256718+05:30', '2026-07-15 16:33:26.256718+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('8e43e4b7-2702-48e7-b9a9-af4742a7b0f1', 'BIN-A1-1-03', 'Slot 3', NULL, true, '2026-07-15 17:44:19.967663+05:30', '2026-07-15 17:44:19.967663+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('f943b60b-545a-4e58-9d33-d2a22ce022d6', 'BIN-A1-1-04', 'Slot 4', NULL, true, '2026-07-15 17:44:19.976156+05:30', '2026-07-15 17:44:19.976156+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', 'BIN-A1-1-05', 'Slot 5', NULL, true, '2026-07-15 17:44:19.977302+05:30', '2026-07-15 17:44:19.977302+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('6fcfd0dd-ba7b-46cc-b65e-e8f3db7f6c25', 'BIN-A1-2-02', 'Slot 2', NULL, true, '2026-07-15 17:44:19.978391+05:30', '2026-07-15 17:44:19.978391+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('9ab22d3a-1118-4a4f-b9d2-69b18e15fe71', 'BIN-A1-2-03', 'Slot 3', NULL, true, '2026-07-15 17:44:19.980018+05:30', '2026-07-15 17:44:19.980018+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('972581db-f07f-43b8-b08a-623c5e6d8fa5', 'BIN-A1-2-04', 'Slot 4', NULL, true, '2026-07-15 17:44:19.981083+05:30', '2026-07-15 17:44:19.981083+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('fdcdb27c-bcb0-4cc5-afc7-b31cea72acca', 'BIN-A1-2-05', 'Slot 5', NULL, true, '2026-07-15 17:44:19.982164+05:30', '2026-07-15 17:44:19.982164+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('88ffbfe5-5eaa-4925-bc89-fd2502f0463c', 'BIN-A1-3-01', 'Slot 1', NULL, true, '2026-07-15 17:44:19.98477+05:30', '2026-07-15 17:44:19.98477+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('e6fb9a2f-d67c-4efc-b105-67f9daee50fe', 'BIN-A1-3-02', 'Slot 2', NULL, true, '2026-07-15 17:44:19.985886+05:30', '2026-07-15 17:44:19.985886+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('f59fb79d-4bb1-4f5f-9bd1-eca5cfbd568f', 'BIN-A1-3-03', 'Slot 3', NULL, true, '2026-07-15 17:44:19.987+05:30', '2026-07-15 17:44:19.987+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('44fa10a6-c836-4c72-8122-7d4f6d76a066', 'BIN-A1-3-04', 'Slot 4', NULL, true, '2026-07-15 17:44:19.988125+05:30', '2026-07-15 17:44:19.988125+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('10131b3a-f2ca-4727-b1b6-141ed87b77e5', 'BIN-A1-3-05', 'Slot 5', NULL, true, '2026-07-15 17:44:19.989204+05:30', '2026-07-15 17:44:19.989204+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('1f6c5a0d-0b0f-4f28-94ef-a8e517e12189', 'BIN-A2-1-01', 'Slot 1', NULL, true, '2026-07-15 17:44:19.993215+05:30', '2026-07-15 17:44:19.993215+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('c8b8da33-446b-46d5-87b0-b2e4494ff31b', 'BIN-A2-1-02', 'Slot 2', NULL, true, '2026-07-15 17:44:19.994313+05:30', '2026-07-15 17:44:19.994313+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('825d5201-2e29-4e5c-b78f-ab1c8415017d', 'BIN-A2-1-03', 'Slot 3', NULL, true, '2026-07-15 17:44:19.995617+05:30', '2026-07-15 17:44:19.995617+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('4f6662b7-73e0-450a-9e3c-e93a324aecca', 'BIN-A2-1-04', 'Slot 4', NULL, true, '2026-07-15 17:44:19.996729+05:30', '2026-07-15 17:44:19.996729+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', 'BIN-A2-1-05', 'Slot 5', NULL, true, '2026-07-15 17:44:19.99776+05:30', '2026-07-15 17:44:19.99776+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('b9114f6e-1bd2-41bc-8e48-57c0da6e829f', 'BIN-A2-2-01', 'Slot 1', NULL, true, '2026-07-15 17:44:19.99983+05:30', '2026-07-15 17:44:19.99983+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('fe027af0-641a-4a45-9b53-da340a94421f', 'BIN-A2-2-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.000866+05:30', '2026-07-15 17:44:20.000866+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('6c514b5c-030d-4eba-b052-71d92ba9008e', 'BIN-A2-2-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.001995+05:30', '2026-07-15 17:44:20.001995+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('05a1b374-e72d-41fa-87ba-fa79d0d122c0', 'BIN-A2-2-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.003044+05:30', '2026-07-15 17:44:20.003044+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('e40dd646-7475-4d57-86b3-d0ba3e4155e2', 'BIN-A2-2-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.00421+05:30', '2026-07-15 17:44:20.00421+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('c4a0f950-f058-463c-8945-becb09abf1ca', 'BIN-A2-3-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.006485+05:30', '2026-07-15 17:44:20.006485+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('e8d7f109-641e-458a-970b-2f7a003fb9e6', 'BIN-A2-3-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.007515+05:30', '2026-07-15 17:44:20.007515+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('53063b28-2d86-4fa8-96d2-2ebc55d3cd36', 'BIN-A2-3-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.008573+05:30', '2026-07-15 17:44:20.008573+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('fdbcc6d0-297d-44fb-abe7-7e44ff6a46de', 'BIN-A2-3-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.009618+05:30', '2026-07-15 17:44:20.009618+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('61455bc3-c805-40e8-93f5-aa26bf779455', 'BIN-A2-3-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.010712+05:30', '2026-07-15 17:44:20.010712+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('b09912a3-b725-40c2-ae0a-eac74938c471', 'BIN-B1-1-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.015606+05:30', '2026-07-15 17:44:20.015606+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('0cbdc7e6-e74f-4f97-b049-908cf99c517f', 'BIN-B1-1-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.016668+05:30', '2026-07-15 17:44:20.016668+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('41f6e7d8-a83d-456d-a57d-f34099ebcbdd', 'BIN-B1-1-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.017766+05:30', '2026-07-15 17:44:20.017766+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('a2b61796-7641-46ac-b6fc-aae29f10a59c', 'BIN-B1-1-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.018795+05:30', '2026-07-15 17:44:20.018795+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('89715684-4e21-416a-8854-a07f5c1f0d85', 'BIN-B1-1-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.019894+05:30', '2026-07-15 17:44:20.019894+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('680c2a1b-3f4b-44c6-af68-ecc5e942df7f', 'BIN-B1-2-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.02216+05:30', '2026-07-15 17:44:20.02216+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('45d92740-a674-4b5d-b650-231fff17f1ab', 'BIN-B1-2-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.02323+05:30', '2026-07-15 17:44:20.02323+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('932318c8-dfab-4834-b48f-b62f3fbaf7d6', 'BIN-B1-2-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.024271+05:30', '2026-07-15 17:44:20.024271+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('d112f546-480c-4be2-a7a8-871e63e62c07', 'BIN-B1-2-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.025317+05:30', '2026-07-15 17:44:20.025317+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('5a266c6a-1b3b-46ed-bdf3-b83420e7ae96', 'BIN-B1-2-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.026348+05:30', '2026-07-15 17:44:20.026348+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('11c997ae-fe2e-41d0-b6f6-9c414a35e8a8', 'BIN-B1-3-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.028569+05:30', '2026-07-15 17:44:20.028569+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('7c3ebf4f-8ef5-43ee-a153-9145de9bc8a1', 'BIN-B1-3-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.029703+05:30', '2026-07-15 17:44:20.029703+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('f21e1b82-b8f2-4cdb-b15d-6735f27cfafc', 'BIN-B1-3-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.030735+05:30', '2026-07-15 17:44:20.030735+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('53e0bed0-0a0b-4f56-80a6-1c87dc085c53', 'BIN-B1-3-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.031717+05:30', '2026-07-15 17:44:20.031717+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('59ffcbb4-643b-42b9-8d49-ce5a06cda1f5', 'BIN-B1-3-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.032779+05:30', '2026-07-15 17:44:20.032779+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('f49142b4-ac84-4071-8431-eaaa3a66764b', 'BIN-B2-1-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.036078+05:30', '2026-07-15 17:44:20.036078+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('53de91ce-e352-45c6-a926-6d773955523f', 'BIN-B2-1-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.037172+05:30', '2026-07-15 17:44:20.037172+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('a6a91df5-ee46-4aab-8848-eb456e0dbaa7', 'BIN-B2-1-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.038206+05:30', '2026-07-15 17:44:20.038206+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('badce3b0-8bda-47b2-979e-4a1b271cfcb0', 'BIN-B2-1-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.039208+05:30', '2026-07-15 17:44:20.039208+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('80ded79a-3eca-4b6f-b589-098daaa5680f', 'BIN-B2-1-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.040198+05:30', '2026-07-15 17:44:20.040198+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('aa1c1288-cbfc-4c82-9c72-d05952ef76c5', 'BIN-B2-2-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.042355+05:30', '2026-07-15 17:44:20.042355+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('85d770aa-9b72-4bde-a27b-9d8501585f6c', 'BIN-B2-2-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.043443+05:30', '2026-07-15 17:44:20.043443+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('130e89dc-212b-4941-b00a-2e3991a14496', 'BIN-B2-2-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.044467+05:30', '2026-07-15 17:44:20.044467+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('2dc66d4d-489c-423d-bd9c-314c74f9e38f', 'BIN-B2-2-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.045531+05:30', '2026-07-15 17:44:20.045531+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('52a358f2-e37f-420a-88a7-67ef577da491', 'BIN-B2-2-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.046563+05:30', '2026-07-15 17:44:20.046563+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('9f0af3cb-e9df-4065-a469-8b0b89bb7cbd', 'BIN-B2-3-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.048547+05:30', '2026-07-15 17:44:20.048547+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('a48d7364-0750-4c6f-8ce2-863e623b3d66', 'BIN-B2-3-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.049585+05:30', '2026-07-15 17:44:20.049585+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('2f2600f3-8233-4b5a-9639-4475aaf6ae43', 'BIN-B2-3-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.050612+05:30', '2026-07-15 17:44:20.050612+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('43b8acef-264c-43cb-9619-02d8c2e51c9c', 'BIN-B2-3-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.051566+05:30', '2026-07-15 17:44:20.051566+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('0df92ec9-64fc-4f87-8cf1-ae55092e090d', 'BIN-B2-3-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.052539+05:30', '2026-07-15 17:44:20.052539+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('911a55e0-83f1-4a13-81cd-47c1029c5235', 'BIN-C1-1-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.056636+05:30', '2026-07-15 17:44:20.056636+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('de3cf553-aed2-4da2-89ec-2bc032f25ed2', 'BIN-C1-1-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.057707+05:30', '2026-07-15 17:44:20.057707+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('bea34877-e474-4e79-adf8-51382bc8d075', 'BIN-C1-1-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.058722+05:30', '2026-07-15 17:44:20.058722+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('9602c31f-02a1-448d-bcb4-758bb344f500', 'BIN-C1-1-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.05969+05:30', '2026-07-15 17:44:20.05969+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('fa4ac4db-5af8-4754-ac2d-bed25b7f0d20', 'BIN-C1-1-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.060671+05:30', '2026-07-15 17:44:20.060671+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('42635f8e-ee68-40e2-b58f-2a86b976a944', 'BIN-C1-2-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.063604+05:30', '2026-07-15 17:44:20.063604+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('ac87af7a-caa4-4350-b378-f99c73ba35d5', 'BIN-C1-2-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.064639+05:30', '2026-07-15 17:44:20.064639+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('aafbac67-c540-475f-b078-121e05967f7e', 'BIN-C1-2-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.065752+05:30', '2026-07-15 17:44:20.065752+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('e7dd637f-b9ab-4f9a-b93f-5b9bd6dded4c', 'BIN-C1-2-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.066762+05:30', '2026-07-15 17:44:20.066762+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('389b0a84-a740-417a-9deb-19ee36fdd2cd', 'BIN-C1-2-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.06776+05:30', '2026-07-15 17:44:20.06776+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('0074a186-b597-480e-8e30-f6b9a1b2c2c9', 'BIN-C1-3-01', 'Slot 1', NULL, true, '2026-07-15 17:44:20.069757+05:30', '2026-07-15 17:44:20.069757+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('c2c6d1ba-1c3e-4763-be1d-bab670427962', 'BIN-C1-3-02', 'Slot 2', NULL, true, '2026-07-15 17:44:20.07094+05:30', '2026-07-15 17:44:20.07094+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('15de6d42-c82e-4a6e-b2dc-31ab96f88c83', 'BIN-C1-3-03', 'Slot 3', NULL, true, '2026-07-15 17:44:20.072047+05:30', '2026-07-15 17:44:20.072047+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('3fcffb3a-41fb-481f-a861-9855e2f3f6c2', 'BIN-C1-3-04', 'Slot 4', NULL, true, '2026-07-15 17:44:20.073221+05:30', '2026-07-15 17:44:20.073221+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('d5bafd86-b1fb-4ca3-9770-9cc5539118b0', 'BIN-C1-3-05', 'Slot 5', NULL, true, '2026-07-15 17:44:20.074317+05:30', '2026-07-15 17:44:20.074317+05:30', NULL, '2b4c31cd-c419-41e2-a450-c7d80075f6b9');
INSERT INTO public.bins VALUES ('f29f6bee-1d1f-4e01-8db0-c91518df3671', 'BIN122333', 'BIN-SEC', 'OPTIONAL', true, '2026-07-22 14:31:42.173385+05:30', '2026-07-22 14:31:42.173385+05:30', NULL, 'e4dfe791-e609-4c87-8f11-c51c8f30c117');
INSERT INTO public.bins VALUES ('d43ee712-3891-4534-a640-247e39009e08', 'BIN-1234554', 'BIN-DC', 'ok', true, '2026-08-05 14:56:13.818535+05:30', '2026-08-05 14:56:13.818535+05:30', NULL, 'efd34ca4-d734-4ae9-a45e-df4fe22bc599');


--
-- Data for Name: cost_center_masters; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: email_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.email_logs VALUES (1, 'FORGOT_PASSWORD', 'shubham@admin.com', 'Reset your password', '<p>Hello shubham,</p>
<p>We received a request to reset your password for Ultra Workspace.</p>
<p>Click the button below to choose a new password:</p>
<p>
  <a
    href="http://localhost:3111/reset-password?token=T5gLMZ3Ac6qHedBLLs5d7iBJjyY_6VENkZG55suZRuc"
    style="display:inline-block;padding:10px 18px;background:#d71920;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;"
  >
    Reset Password
  </a>
</p>
<p>This link expires in 30 minutes.</p>
<p>If the button does not work, copy and paste this URL into your browser:</p>
<p><a href="http://localhost:3111/reset-password?token=T5gLMZ3Ac6qHedBLLs5d7iBJjyY_6VENkZG55suZRuc">http://localhost:3111/reset-password?token=T5gLMZ3Ac6qHedBLLs5d7iBJjyY_6VENkZG55suZRuc</a></p>
<p>If you did not request this, you can safely ignore this email.</p>
<p>Regards,<br>Ultra Workspace</p>', 'sent', NULL, '2026-07-30 16:19:34.386795+05:30');
INSERT INTO public.email_logs VALUES (2, 'PASSWORD_RESET', 'shubham@admin.com', 'Your password was changed', '<p>Hello shubham,</p>
<p>Your password has been updated successfully.</p>
<p>If you did not make this change, please contact your administrator immediately.</p>', 'sent', NULL, '2026-07-30 16:22:48.688006+05:30');
INSERT INTO public.email_logs VALUES (3, 'USER_CREATED', 'shubham@wi.com', 'Welcome, shubham4', '<p>Hello shubham4,</p>
<p>Your account has been created and is now active.</p>
<p>You can sign in with your registered email: <strong>shubham@wi.com</strong>.</p>
<p><strong>Temporary password:</strong> +UdL!W{&amp;u5+7DyIDxGv=</p>
<p>Please change your password after you sign in.</p>', 'sent', NULL, '2026-07-31 04:18:18.600994+05:30');
INSERT INTO public.email_logs VALUES (4, 'USER_CREATED', 'rashi.magar@gmail.com', 'Welcome, Rashi', '<p>Hello Rashi,</p>
<p>Your account has been created and is now active.</p>
<p>You can sign in with your registered email: <strong>rashi.magar@gmail.com</strong>.</p>
<p><strong>Temporary password:</strong> H3&amp;2PLmXn+x5yF%-cnUL</p>
<p>Please change your password after you sign in.</p>', 'sent', NULL, '2026-07-31 13:37:58.787293+05:30');


--
-- Data for Name: email_template_mappings; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.email_template_mappings VALUES (1, 'USER_CREATED', 1, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (2, 'FORGOT_PASSWORD', 2, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (3, 'PASSWORD_RESET', 3, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (4, 'MFA_SETUP_REQUIRED', 4, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (5, 'MFA_SETUP_REMINDER', 5, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (6, 'MFA_ENABLED', 6, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (7, 'TASK_ASSIGNED', 7, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (8, 'TASK_APPROVED', 8, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (9, 'TASK_REJECTED', 9, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (10, 'TASK_REWORK_REQUIRED', 10, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (11, 'TASK_RESUBMITTED', 11, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (12, 'ORDER_ASSIGNED', 12, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (13, 'ORDER_REJECTED', 13, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (14, 'ORDER_COMPLETED', 14, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_template_mappings VALUES (15, 'ORDER_RETURNED_FOR_EXECUTION', 15, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');


--
-- Data for Name: email_templates; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.email_templates VALUES (3, 'Password reset (confirmation)', 'PASSWORD_RESET', 'Your password was changed', '<p>Hello {{user_name}},</p>
<p>Your password has been updated successfully.</p>
<p>If you did not make this change, please contact your administrator immediately.</p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (4, 'MFA setup required', 'MFA_SETUP_REQUIRED', 'Action required: Set up MFA', '<p>Hello {{user_name}},</p>
<p>Your organization requires multi-factor authentication (MFA).</p>
<p><a href="{{setup_link}}">Set up your authenticator app</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (5, 'MFA setup reminder', 'MFA_SETUP_REMINDER', 'Reminder: Set up MFA', '<p>Hello {{user_name}},</p>
<p>This is a reminder to complete MFA setup.</p>
<p><a href="{{setup_link}}">Set up your authenticator app</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (6, 'MFA enabled (confirmation)', 'MFA_ENABLED', 'MFA enabled', '<p>Hello {{user_name}},</p>
<p>MFA has been enabled on your account.</p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (8, 'Task approved', 'TASK_APPROVED', 'Task approved: {{task_name}}', '<p>Hello {{user_name}},</p>
<p>Your task was approved.</p>
<p><strong>{{task_name}}</strong></p>
<p>Entity: {{entity_name}}</p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (9, 'Task rejected', 'TASK_REJECTED', 'Task rejected: {{task_name}}', '<p>Hello {{user_name}},</p>
<p>Your task was rejected.</p>
<p><strong>{{task_name}}</strong></p>
<p>Entity: {{entity_name}}</p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (1, 'User created (basic)', 'USER_CREATED', 'Welcome, {{user_name}}', '<p>Hello {{user_name}},</p>
<p>Your account has been created and is now active.</p>
<p>You can sign in with your registered email: <strong>{{email}}</strong>.</p>
<p><strong>Temporary password:</strong> {{temp_password}}</p>
<p>Please change your password after you sign in.</p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (10, 'Task rework required', 'TASK_REWORK_REQUIRED', 'Rework required: {{entity_name}}', '<p>Hello {{user_name}},</p>
<p>Your request requires rework.</p>
<p><strong>Reason:</strong> {{rejection_reason}}</p>
<p><a href="{{task_link}}">Open task</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (11, 'Task resubmitted', 'TASK_RESUBMITTED', 'Resubmitted: {{entity_name}}', '<p>Hello {{user_name}},</p>
<p>The request has been resubmitted for approval.</p>
<p><a href="{{task_link}}">Open request</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (2, 'Forgot password (reset link)', 'FORGOT_PASSWORD', 'Reset your password', '<p>Hello {{user_name}},</p>
<p>We received a request to reset your password for {{company_name}}.</p>
<p>Click the button below to choose a new password:</p>
<p>
  <a
    href="{{reset_link}}"
    style="display:inline-block;padding:10px 18px;background:#d71920;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;"
  >
    Reset Password
  </a>
</p>
<p>This link expires in {{expiry_minutes}} minutes.</p>
<p>If the button does not work, copy and paste this URL into your browser:</p>
<p><a href="{{reset_link}}">{{reset_link}}</a></p>
<p>If you did not request this, you can safely ignore this email.</p>
<p>Regards,<br>{{company_name}}</p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (7, 'Task assigned', 'TASK_ASSIGNED', 'New task assigned: {{task_name}}', '<p>Hello {{user_name}},</p>
<p>A new approval task has been assigned to your role.</p>
<p><strong>{{task_name}}</strong></p>
<p>Entity: {{entity_name}}</p>
<p><a href="{{task_link}}">Open task</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (12, 'Physical order assigned', 'ORDER_ASSIGNED', 'Physical order assigned: {{order_number}}', '<p>Hello {{user_name}},</p>
<p>A physical verification order has been assigned to you.</p>
<p><strong>Order:</strong> {{order_number}}</p>
<p><a href="{{order_link}}">Open order</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (13, 'Physical order rejected', 'ORDER_REJECTED', 'Physical order rejected: {{order_number}}', '<p>Hello {{user_name}},</p>
<p>Your physical verification order was rejected.</p>
<p><strong>Order:</strong> {{order_number}}</p>
<p><strong>Reason:</strong> {{reason}}</p>
<p><a href="{{order_link}}">View order</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (14, 'Physical order completed', 'ORDER_COMPLETED', 'Physical order completed: {{order_number}}', '<p>Hello {{user_name}},</p>
<p>The physical verification order has been completed.</p>
<p><strong>Order:</strong> {{order_number}}</p>
<p><a href="{{order_link}}">View order</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.email_templates VALUES (15, 'Physical order returned for execution', 'ORDER_RETURNED_FOR_EXECUTION', 'Order returned for re-work: {{order_number}}', '<p>Hello {{user_name}},</p>
<p>Closure approval was rejected. Please re-verify the rejected assets and submit again.</p>
<p><strong>Order:</strong> {{order_number}}</p>
<p><strong>Reason:</strong> {{reason}}</p>
<p><a href="{{order_link}}">Open order</a></p>', NULL, true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');


--
-- Data for Name: features; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.features VALUES (2, 'email_templates', 'Email templates', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (3, 'auth_policy', 'Authentication policy', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (4, 'mfa', 'Multi-factor authentication', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (5, 'mobile', 'Mobile app', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (6, 'mobile_asset', 'Assets (mobile)', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (7, 'mobile_order', 'Orders (mobile)', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (8, 'users', 'Users', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (1, 'org_units', 'Plants', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.features VALUES (9, 'warehouse', 'Warehouses', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (10, 'storage_location', 'Storage Locations', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (15, 'storage_type', 'Storage Types', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (16, 'bin', 'Bins', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (17, 'purchase_order', 'Purchase Orders', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (18, 'warehouse_ops_inventory', 'Inventory', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (19, 'warehouse_ops_materials', 'Materials', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (20, 'warehouse_ops_storage_units', 'Storage Units', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (21, 'warehouse_ops_labels', 'Labels', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (22, 'warehouse_ops_tasks', 'Warehouse Tasks', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (23, 'warehouse_ops_physical_inventory', 'Inventory Count', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (24, 'roles', 'Roles', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (25, 'permissions', 'Permissions', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (26, 'settings', 'Settings', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (27, 'features', 'Features', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (28, 'approval', 'Approvals', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (29, 'task', 'Tasks', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (30, 'report', 'Reports', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.features VALUES (31, 'rack', 'Racks', NULL, '2026-08-06 12:12:43.482769+05:30');


--
-- Data for Name: functional_location_masters; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: inventory_quants; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.inventory_quants VALUES ('6910366d-cfa3-4e93-8aec-b16b07c09737', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '778edcb2-46a6-4239-a32a-88bb6855d824', '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', NULL, NULL, NULL, NULL, NULL, 150.000, 0.000, 0.000, 'PR', NULL, '2026-07-15 16:33:26.290882+05:30', '2026-07-15 16:33:26.290882+05:30');
INSERT INTO public.inventory_quants VALUES ('08a6136e-e7c2-4faf-80dd-97e3a3f81132', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '778edcb2-46a6-4239-a32a-88bb6855d824', 'ce42d575-a536-417a-9b0a-f949097eaec1', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 67.000, 0.000, 0.000, 'PC', NULL, '2026-07-15 17:44:44.499044+05:30', '2026-07-15 17:44:44.499044+05:30');
INSERT INTO public.inventory_quants VALUES ('986412cc-15a9-41e8-9c3b-82b6d2609617', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '8e43e4b7-2702-48e7-b9a9-af4742a7b0f1', '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 22.000, 0.000, 0.000, 'PR', NULL, '2026-07-15 17:44:44.506223+05:30', '2026-07-15 17:44:44.506223+05:30');
INSERT INTO public.inventory_quants VALUES ('36fd0af9-fa65-4fa1-bf84-7f8c79b7b1d4', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'f943b60b-545a-4e58-9d33-d2a22ce022d6', '6c8965d3-df4c-4e32-867b-b2b3472150fd', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 389.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.507846+05:30', '2026-07-15 17:44:44.507846+05:30');
INSERT INTO public.inventory_quants VALUES ('db9905b5-ba3c-4831-bcd6-0c0b14b29cdb', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '440da423-7d36-46e6-93ff-bb36400443d6', 'fc9f6936-d1a8-4073-9acf-b80a9ed52b09', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 135.000, 0.000, 0.000, 'RL', NULL, '2026-07-15 17:44:44.558633+05:30', '2026-07-15 17:44:44.558633+05:30');
INSERT INTO public.inventory_quants VALUES ('5c86e3b7-84a9-4bd6-8c8d-679c754eb471', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '6fcfd0dd-ba7b-46cc-b65e-e8f3db7f6c25', '69d0ae77-dbb1-438e-9351-8c27e9302bfd', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 124.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.560974+05:30', '2026-07-15 17:44:44.560974+05:30');
INSERT INTO public.inventory_quants VALUES ('b07f040d-c153-4269-a411-2702a52ea106', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '9ab22d3a-1118-4a4f-b9d2-69b18e15fe71', '126be7d1-ec60-4c2e-b624-ae4dc85a6380', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 81.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.563001+05:30', '2026-07-15 17:44:44.563001+05:30');
INSERT INTO public.inventory_quants VALUES ('677f8ff2-a396-4d40-b745-f885db0004ac', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '972581db-f07f-43b8-b08a-623c5e6d8fa5', '6fc664c9-27ac-4658-ab5d-1d9a3937e2e0', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 387.000, 0.000, 0.000, 'RL', NULL, '2026-07-15 17:44:44.564647+05:30', '2026-07-15 17:44:44.564647+05:30');
INSERT INTO public.inventory_quants VALUES ('9fb1d514-124c-4806-9a72-927cc8b4ab10', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'fdcdb27c-bcb0-4cc5-afc7-b31cea72acca', '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 62.000, 0.000, 0.000, 'PR', NULL, '2026-07-15 17:44:44.56868+05:30', '2026-07-15 17:44:44.56868+05:30');
INSERT INTO public.inventory_quants VALUES ('f3379bd6-47ea-4c16-884d-37815a5aa1da', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '88ffbfe5-5eaa-4925-bc89-fd2502f0463c', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 356.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.575262+05:30', '2026-07-15 17:44:44.575262+05:30');
INSERT INTO public.inventory_quants VALUES ('8f0ea5e7-6044-4a15-ad12-2921e4babec4', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'e6fb9a2f-d67c-4efc-b105-67f9daee50fe', 'ce42d575-a536-417a-9b0a-f949097eaec1', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 389.000, 0.000, 0.000, 'PC', NULL, '2026-07-15 17:44:44.579734+05:30', '2026-07-15 17:44:44.579734+05:30');
INSERT INTO public.inventory_quants VALUES ('6f894ee9-4bde-43d4-94f1-3283fe31414b', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'f59fb79d-4bb1-4f5f-9bd1-eca5cfbd568f', '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 466.000, 0.000, 0.000, 'PR', NULL, '2026-07-15 17:44:44.58113+05:30', '2026-07-15 17:44:44.58113+05:30');
INSERT INTO public.inventory_quants VALUES ('897ffb9d-a7da-4176-bc08-3b696521ad46', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '44fa10a6-c836-4c72-8122-7d4f6d76a066', '6c8965d3-df4c-4e32-867b-b2b3472150fd', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 289.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.582463+05:30', '2026-07-15 17:44:44.582463+05:30');
INSERT INTO public.inventory_quants VALUES ('f4ba1e59-a9e7-4d21-9f07-ce149325bc66', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '10131b3a-f2ca-4727-b1b6-141ed87b77e5', 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 54.000, 0.000, 0.000, 'L', NULL, '2026-07-15 17:44:44.583779+05:30', '2026-07-15 17:44:44.583779+05:30');
INSERT INTO public.inventory_quants VALUES ('b29dff4c-269d-42ab-a581-6dffde06ea0a', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '1f6c5a0d-0b0f-4f28-94ef-a8e517e12189', 'fc9f6936-d1a8-4073-9acf-b80a9ed52b09', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 312.000, 0.000, 0.000, 'RL', NULL, '2026-07-15 17:44:44.585144+05:30', '2026-07-15 17:44:44.585144+05:30');
INSERT INTO public.inventory_quants VALUES ('d5c69d58-ed00-4a42-8b07-eae58b489d78', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'c8b8da33-446b-46d5-87b0-b2e4494ff31b', '69d0ae77-dbb1-438e-9351-8c27e9302bfd', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 226.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.586416+05:30', '2026-07-15 17:44:44.586416+05:30');
INSERT INTO public.inventory_quants VALUES ('2baf485b-d19f-41ab-9fbb-adf8e94b9bd1', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '825d5201-2e29-4e5c-b78f-ab1c8415017d', '126be7d1-ec60-4c2e-b624-ae4dc85a6380', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 26.000, 0.000, 0.000, 'EA', NULL, '2026-07-15 17:44:44.587803+05:30', '2026-07-15 17:44:44.587803+05:30');
INSERT INTO public.inventory_quants VALUES ('fa31bd42-0c9f-4063-926a-2e3fa3bcef70', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '4f6662b7-73e0-450a-9e3c-e93a324aecca', '6fc664c9-27ac-4658-ab5d-1d9a3937e2e0', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 25.000, 0.000, 0.000, 'RL', NULL, '2026-07-15 17:44:44.58921+05:30', '2026-07-15 17:44:44.58921+05:30');
INSERT INTO public.inventory_quants VALUES ('533583ba-cad3-4868-ad4a-b3ef14728da8', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 0.000, 0.000, 0.000, 'PR', '2026-07-21', '2026-07-15 17:44:44.590456+05:30', '2026-07-21 12:29:33.800855+05:30');
INSERT INTO public.inventory_quants VALUES ('eeec74ff-ebe5-4f04-9d9f-503e4249dafc', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '3d2b6147-b176-4aff-bcd9-6e6ed83a62c5', 'ec9e726d-0232-448a-a32c-77f662aeb76f', '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 57.000, 0.000, 0.000, 'PR', '2026-07-21', '2026-07-21 12:29:33.800855+05:30', '2026-07-21 12:29:33.800855+05:30');
INSERT INTO public.inventory_quants VALUES ('320f5b07-8c52-4eab-b734-450b49f6bf0c', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', '6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 490.000, 0.000, 0.000, 'EA', '2026-07-21', '2026-07-15 16:33:26.278698+05:30', '2026-07-21 16:25:49.274329+05:30');
INSERT INTO public.inventory_quants VALUES ('1c4a1485-1441-48ab-a979-109fb157cfff', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', 'a63fd57a-cc42-4b34-9008-34709390c4ee', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 0.000, 0.000, 0.000, 'UNIT', '2026-07-31', '2026-07-30 18:23:10.868548+05:30', '2026-07-31 02:57:48.584677+05:30');
INSERT INTO public.inventory_quants VALUES ('e3c9e725-de82-4b31-a1ea-2e783412c688', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', '5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', '7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', NULL, NULL, 10.000, 0.000, 0.000, 'EA', '2026-07-22', '2026-07-22 13:06:29.27972+05:30', '2026-07-22 13:06:29.27972+05:30');
INSERT INTO public.inventory_quants VALUES ('535a8144-23dd-4b51-bf62-4ecda030f295', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', NULL, '52fd9f7d-487f-4873-90de-aed677aff823', NULL, NULL, 0.000, 0.000, 0.000, 'PR', '2026-07-22', '2026-07-22 12:44:56.374335+05:30', '2026-07-22 13:09:09.017429+05:30');
INSERT INTO public.inventory_quants VALUES ('65e68726-e60e-4d44-abdb-8090a22ed12b', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', '8d1d9535-af32-4ea5-b758-e1ab88c50559', '16fb0f77-89d5-4411-9a84-221ff32b4531', NULL, NULL, 1.000, 0.000, 0.000, 'BOX', '2026-08-04', '2026-08-04 18:47:36.629278+05:30', '2026-08-04 18:47:36.629278+05:30');
INSERT INTO public.inventory_quants VALUES ('c7a0246f-f614-4034-aefe-6c542d5c10de', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', NULL, '52fd9f7d-487f-4873-90de-aed677aff823', NULL, NULL, 0.000, 0.000, 0.000, 'PR', '2026-08-05', '2026-07-27 17:29:04.952392+05:30', '2026-08-05 16:10:38.980881+05:30');
INSERT INTO public.inventory_quants VALUES ('1825f6e3-87fc-4b94-b0c4-34cb925ad91a', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 'd3ea31c4-f506-404b-9237-689733a096ca', '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 0.000, 0.000, 0.000, 'EA', '2026-07-31', '2026-07-31 04:57:58.782537+05:30', '2026-07-31 10:10:55.653517+05:30');
INSERT INTO public.inventory_quants VALUES ('9c03db39-486a-4db0-b049-b28c6aa7df84', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', NULL, '52fd9f7d-487f-4873-90de-aed677aff823', NULL, NULL, 0.000, 0.000, 0.000, 'PR', '2026-07-27', '2026-07-22 13:09:09.017429+05:30', '2026-07-27 17:29:04.952392+05:30');
INSERT INTO public.inventory_quants VALUES ('9d7034eb-5f47-40f3-9639-ed087bab3eda', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 0.000, 0.000, 0.000, 'UNIT', '2026-07-30', '2026-07-30 18:22:21.151593+05:30', '2026-07-30 18:23:10.868548+05:30');
INSERT INTO public.inventory_quants VALUES ('5b3508df-5b4c-4f83-8503-0aabad2908bb', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 'd3ea31c4-f506-404b-9237-689733a096ca', '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 1.000, 0.000, 0.000, 'EA', '2026-07-31', '2026-07-31 10:10:55.653517+05:30', '2026-07-31 10:10:55.653517+05:30');
INSERT INTO public.inventory_quants VALUES ('43f8965a-8db3-40ce-a4d5-9aa91e41017b', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', 'a63fd57a-cc42-4b34-9008-34709390c4ee', '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 0.000, 0.000, 0.000, 'UNIT', '2026-08-05', '2026-07-31 13:56:58.110134+05:30', '2026-08-05 16:10:42.842585+05:30');
INSERT INTO public.inventory_quants VALUES ('ddea8b13-3140-4951-913d-515befe0a5d9', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 'b08007ec-2d37-4d23-830f-41f7fd8e765e', NULL, NULL, 0.000, 0.000, 0.000, 'EA', '2026-07-31', '2026-07-27 18:31:04.075907+05:30', '2026-07-31 10:11:08.504074+05:30');
INSERT INTO public.inventory_quants VALUES ('13f83feb-cc9f-4937-b310-6bb93b14f3f4', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 'b08007ec-2d37-4d23-830f-41f7fd8e765e', NULL, NULL, 10.000, 0.000, 0.000, 'EA', '2026-07-31', '2026-07-31 10:11:08.504074+05:30', '2026-07-31 10:11:08.504074+05:30');
INSERT INTO public.inventory_quants VALUES ('b404ec9b-38db-4a0c-91d6-3129f5cad2fb', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'efd34ca4-d734-4ae9-a45e-df4fe22bc599', '5aa1d370-ccea-4a49-8a11-6b8dffd63317', '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 0.000, 0.000, 0.000, 'UNIT', '2026-07-31', '2026-07-31 10:25:34.786153+05:30', '2026-07-31 13:56:58.110134+05:30');
INSERT INTO public.inventory_quants VALUES ('c40fdc3f-d275-477c-9555-517421c38bf6', 13, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 0.000, 0.000, 0.000, 'L', '2026-08-03', '2026-07-15 17:44:44.509488+05:30', '2026-08-03 17:06:25.536947+05:30');
INSERT INTO public.inventory_quants VALUES ('dd36cc5c-af9c-40b2-9bdc-85a9e2240d52', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, NULL, '16d8b0a4-ad36-408c-bc8f-636c4748dc4a', NULL, NULL, 140.000, 0.000, 0.000, 'L', '2026-08-03', '2026-07-22 13:08:40.607158+05:30', '2026-08-03 17:06:25.536947+05:30');
INSERT INTO public.inventory_quants VALUES ('b3fefc1a-f5cf-4f89-ac2f-babe96e65202', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', '2c9baf33-5443-424a-9c30-b52c7fd78da1', '6c8965d3-df4c-4e32-867b-b2b3472150fd', '205b64cd-7d2b-4347-94eb-9cc35cbe3758', NULL, '82472996-22fa-4627-bde4-c00984c608b7', NULL, NULL, 5.000, 0.000, 0.000, 'EA', '2026-08-05', '2026-08-05 18:38:57.050187+05:30', '2026-08-05 18:38:57.050187+05:30');


--
-- Data for Name: inventory_transactions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.inventory_transactions VALUES ('25032ede-6318-4756-8df9-6c4691125704', 'WHTXN-20260721065933829875', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260721065933829875', '1', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', 'ec9e726d-0232-448a-a32c-77f662aeb76f', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 57.000, 'PR', '2026-07-21 12:29:33.829871+05:30', 4, 'POSTED', 'Bin transfer MAT-GLOVES-L from BIN-A2-1-05 to BIN-BLK-01', '2026-07-21 12:29:33.800855+05:30');
INSERT INTO public.inventory_transactions VALUES ('77a98ec9-81a7-4b5b-a195-e16beb16cfce', 'WHTXN-20260721105549311913', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_ORDER', 'WMSD-ISS-0001', '10', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', '6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', NULL, NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 10.000, 'UNIT', '2026-07-21 16:25:49.311932+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-07-21 16:25:49.274329+05:30');
INSERT INTO public.inventory_transactions VALUES ('70924123-fa1c-4855-8c0a-52e8041be06f', 'WHTXN-20260721110423885362', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_RESERVATION', 'WMSD-ISR-0001', '10', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', NULL, NULL, NULL, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, 10.000, 'L', '2026-07-21 16:34:23.885398+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-07-21 16:34:23.850727+05:30');
INSERT INTO public.inventory_transactions VALUES ('31f9e9eb-c66f-4d4d-9caa-554abd11d061', 'WHTXN-20260722071456397634', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GR1710', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', 10000.000, 'PR', '2026-07-22 12:44:56.3977+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-07-22 12:44:56.374335+05:30');
INSERT INTO public.inventory_transactions VALUES ('ec6be310-6669-40e0-8274-bb3e2dbad672', 'WHTXN-20260722073629302868', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GR-100', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '5aa1d370-ccea-4a49-8a11-6b8dffd63317', '7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', '7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 10.000, 'EA', '2026-07-22 13:06:29.302911+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-07-22 13:06:29.27972+05:30');
INSERT INTO public.inventory_transactions VALUES ('714f951e-b65d-488e-9ee4-1335840a569f', 'WHTXN-20260722073840634987', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260722073840634987', '1', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', 'b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', NULL, NULL, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, 140.000, 'L', '2026-07-22 13:08:40.634981+05:30', 4, 'POSTED', 'Bin transfer MAT-OIL-5W30 from BIN-A1-1-05 to BIN-A2-1-05', '2026-07-22 13:08:40.607158+05:30');
INSERT INTO public.inventory_transactions VALUES ('84dee9a3-65e9-4589-b413-121dfe8b9a0a', 'WHTXN-20260722073909038697', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260722073909038697', '1', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', 10000.000, 'PR', '2026-07-22 13:09:09.038692+05:30', 4, 'POSTED', 'Bin transfer MAT-GLOVES-L from SHUBH-BIN9001 to HUB-00001', '2026-07-22 13:09:09.017429+05:30');
INSERT INTO public.inventory_transactions VALUES ('655d4bf4-bd63-4158-8f75-d02a288b40e7', 'WHTXN-20260723092150491114', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260723092150491114', '1', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', NULL, NULL, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, 140.000, 'L', '2026-07-23 14:51:50.491109+05:30', 4, 'POSTED', 'Bin transfer MAT-OIL-5W30 from BIN-A2-1-05 to BIN-A1-1-05', '2026-07-23 14:51:50.465512+05:30');
INSERT INTO public.inventory_transactions VALUES ('4bfdf801-d624-432d-862d-72a2643f3016', 'WHTXN-20260723092619261756', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_ORDER', 'WMSD-ISS-0002', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', NULL, NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 20.000, 'PR', '2026-07-23 14:56:19.261786+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-07-23 14:56:19.234601+05:30');
INSERT INTO public.inventory_transactions VALUES ('0e216fba-b9a0-4482-afbb-d3b0e61fea8e', 'WHTXN-20260727115904992309', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260727115904992309', '1', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', 9980.000, 'PR', '2026-07-27 17:29:04.992305+05:30', 4, 'POSTED', 'Bin transfer MAT-GLOVES-L from HUB-00001 to BIN-1224444', '2026-07-27 17:29:04.952392+05:30');
INSERT INTO public.inventory_transactions VALUES ('b60c384f-3ad2-4090-8ec5-ae3a5ed1109b', 'WHTXN-20260727130104111576', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GR-20260717041428419549', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 10.000, 'EA', '2026-07-27 18:31:04.111679+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-07-27 18:31:04.075907+05:30');
INSERT INTO public.inventory_transactions VALUES ('b1e13249-932c-4b4e-b57f-69e209fcbd0b', 'WHTXN-20260730125221174677', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GR-99', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', 80.000, 'UNIT', '2026-07-30 18:22:21.174741+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-07-30 18:22:21.151593+05:30');
INSERT INTO public.inventory_transactions VALUES ('607a1b12-fc50-4dac-8c2e-78ffc1bb0f7e', 'WHTXN-20260730125310900457', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260730125310900457', '1', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'a63fd57a-cc42-4b34-9008-34709390c4ee', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', 80.000, 'UNIT', '2026-07-30 18:23:10.90045+05:30', 4, 'POSTED', 'Bin transfer MAT-002 from BIN-1112211 to 1122BI', '2026-07-30 18:23:10.868548+05:30');
INSERT INTO public.inventory_transactions VALUES ('9a25b649-31be-405c-8a90-ec2cef6c2ec9', 'WHTXN-20260730125917860090', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_ORDER', 'WMSD-ISS-0005', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, '6feb2811-abca-44eb-af03-4b3b9e67cbb1', NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, 50.000, 'UNIT', '2026-07-30 18:29:17.860157+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-07-30 18:29:17.842199+05:30');
INSERT INTO public.inventory_transactions VALUES ('e91e476c-8d91-4ea8-9f21-271ef445a510', 'WHTXN-20260730130244191302', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_ORDER', 'WMSD-ISS-0006', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, '6feb2811-abca-44eb-af03-4b3b9e67cbb1', NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, 20.000, 'UNIT', '2026-07-30 18:32:44.191411+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-07-30 18:32:44.170186+05:30');
INSERT INTO public.inventory_transactions VALUES ('593c673a-c209-4170-9246-986e43353334', 'WHTXN-20260730212748617942', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_RESERVATION', 'WMSD-ISR-0002', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, 10.000, 'UNIT', '2026-07-31 02:57:48.617981+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-07-31 02:57:48.584677+05:30');
INSERT INTO public.inventory_transactions VALUES ('4f16ebf0-5006-41bb-938a-c0c10136fcf3', 'WHTXN-20260730232758810865', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'G002', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', 'd3ea31c4-f506-404b-9237-689733a096ca', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', '2026-07-31 04:57:58.810925+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-07-31 04:57:58.782537+05:30');
INSERT INTO public.inventory_transactions VALUES ('88aeaf0e-94da-4167-8718-d5933d17e4b4', 'WHTXN-20260731044055669092', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260731044055669092', '1', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', 'd3ea31c4-f506-404b-9237-689733a096ca', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', '2026-07-31 10:10:55.669085+05:30', 4, 'POSTED', 'Bin transfer MAT-CB-10 from BIN-1112211 to HUB-00001', '2026-07-31 10:10:55.653517+05:30');
INSERT INTO public.inventory_transactions VALUES ('1fcd7b26-130e-49cb-9fe9-6f081818c4a9', 'WHTXN-20260731044108516672', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260731044108516672', '1', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 10.000, 'EA', '2026-07-31 10:11:08.516669+05:30', 4, 'POSTED', 'Bin transfer MAT-CB-10 from BIN-1112211 to HUB-00001', '2026-07-31 10:11:08.504074+05:30');
INSERT INTO public.inventory_transactions VALUES ('35237e43-dcd3-4370-840c-0e9705edf2c6', 'WHTXN-20260731045534805895', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GRN100111', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '5aa1d370-ccea-4a49-8a11-6b8dffd63317', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', '2026-07-31 10:25:34.805987+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-07-31 10:25:34.786153+05:30');
INSERT INTO public.inventory_transactions VALUES ('2da38665-5183-4fe8-b31a-59add42506fb', 'WHTXN-20260731082658147364', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260731082658147364', '1', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', '2026-07-31 13:56:58.147358+05:30', 4, 'POSTED', 'Bin transfer MAT-GLOVES-L from BIN-223344-22 to 1122BI', '2026-07-31 13:56:58.110134+05:30');
INSERT INTO public.inventory_transactions VALUES ('0a5cfb34-d81f-45b4-aac2-c27c956a8835', 'WHTXN-20260803113625552385', '2b5fa984-9dfa-4652-b797-40c826cee856', 'BIN_TRANSFER', 'BIN_TRANSFER', 'WHTXN-20260803113625552385', '1', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', 'b5112636-3bbb-4b3a-81bb-aeb3c9b9c65c', NULL, NULL, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, 140.000, 'L', '2026-08-03 17:06:25.552378+05:30', 4, 'POSTED', 'Bin transfer MAT-OIL-5W30 from BIN-A1-1-05 to BIN-A2-1-05', '2026-08-03 17:06:25.536947+05:30');
INSERT INTO public.inventory_transactions VALUES ('96b6445b-3a48-497d-933d-1ae70d285abf', 'WHTXN-20260803114705553906', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_ORDER', 'WMSD-ISS-0015', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', NULL, NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 10.000, 'PR', '2026-08-03 17:17:05.553938+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-08-03 17:17:05.517569+05:30');
INSERT INTO public.inventory_transactions VALUES ('54e0ee39-5993-4472-a2e7-2d670dc78f0d', 'WHTXN-20260804131736652249', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GR-102', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', '8d1d9535-af32-4ea5-b758-e1ab88c50559', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', '2026-08-04 18:47:36.652298+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-08-04 18:47:36.629278+05:30');
INSERT INTO public.inventory_transactions VALUES ('d73f7d79-ed1a-49be-8a15-419a11752805', 'WHTXN-20260805104039010961', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_RESERVATION', 'WMSD-ISR-0005', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', NULL, NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 9970.000, 'PR', '2026-08-05 16:10:39.010987+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-08-05 16:10:38.980881+05:30');
INSERT INTO public.inventory_transactions VALUES ('0bf25792-2342-4fc7-b482-2c7d0d916537', 'WHTXN-20260805104042854053', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'PICK_CONFIRM', 'ISSUE_RESERVATION', 'WMSD-ISR-0005', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', '2026-08-05 16:10:42.854118+05:30', 4, 'POSTED', 'Pick confirmed via warehouse task', '2026-08-05 16:10:42.842585+05:30');
INSERT INTO public.inventory_transactions VALUES ('0659a6a6-03f5-4dfb-88e0-26d3945b33b2', 'WHTXN-20260805130857082075', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'PUTAWAY_CONFIRM', 'GOODS_RECEIPT', 'GR2030', '10', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '2c9baf33-5443-424a-9c30-b52c7fd78da1', NULL, NULL, '6c8965d3-df4c-4e32-867b-b2b3472150fd', '205b64cd-7d2b-4347-94eb-9cc35cbe3758', 5.000, 'EA', '2026-08-05 18:38:57.082234+05:30', 4, 'POSTED', 'Put away confirmed via warehouse task', '2026-08-05 18:38:57.050187+05:30');


--
-- Data for Name: material_batches; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.material_batches VALUES ('dea11301-e8d8-4b01-80eb-1e3832d85c8b', 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', 'NNDJKDK', NULL, NULL, NULL, true, '2026-07-17 09:44:28.417982+05:30', '2026-07-17 09:44:28.417982+05:30');
INSERT INTO public.material_batches VALUES ('df657bf9-c32c-4257-afeb-038174c1b5fe', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '56', NULL, NULL, NULL, true, '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.material_batches VALUES ('190b09b7-b4ff-41be-b8fd-b500ecdbd897', '7f759cf9-8b21-4728-87dc-f09559c7097d', '67', NULL, NULL, NULL, true, '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.material_batches VALUES ('8d01237b-fa00-40ec-9928-98aa622a51c7', '6c8965d3-df4c-4e32-867b-b2b3472150fd', '45', NULL, NULL, NULL, true, '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.material_batches VALUES ('940dae5e-3cc7-41ed-b404-fee856096060', '69d0ae77-dbb1-438e-9351-8c27e9302bfd', '190', NULL, NULL, NULL, true, '2026-07-22 12:13:22.722652+05:30', '2026-07-22 12:13:22.722652+05:30');
INSERT INTO public.material_batches VALUES ('c2bcffd8-c6e7-43a9-9c0b-5448d12561a3', 'ce42d575-a536-417a-9b0a-f949097eaec1', 'AOOQ', NULL, NULL, NULL, true, '2026-07-22 12:13:22.722652+05:30', '2026-07-22 12:13:22.722652+05:30');
INSERT INTO public.material_batches VALUES ('8d0dfbb6-bca1-482f-b1b6-c087cb214ab6', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'JDD', NULL, NULL, NULL, true, '2026-07-22 12:19:06.675397+05:30', '2026-07-22 12:19:06.675397+05:30');
INSERT INTO public.material_batches VALUES ('7fe5e010-5e3b-4be2-9c5a-ccd2656dd043', '126be7d1-ec60-4c2e-b624-ae4dc85a6380', 'WW', NULL, NULL, NULL, true, '2026-07-22 12:22:00.879164+05:30', '2026-07-22 12:22:00.879164+05:30');
INSERT INTO public.material_batches VALUES ('951973d4-6520-400e-a539-46334e48305e', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '1EEE', NULL, NULL, NULL, true, '2026-07-22 12:27:19.348312+05:30', '2026-07-22 12:27:19.348312+05:30');
INSERT INTO public.material_batches VALUES ('d332db94-eacb-435e-a3db-d80ac6da3057', '7f759cf9-8b21-4728-87dc-f09559c7097d', '1002', NULL, NULL, NULL, true, '2026-07-22 12:32:56.196726+05:30', '2026-07-22 12:32:56.196726+05:30');
INSERT INTO public.material_batches VALUES ('7a1bcd37-de9b-4049-a6ae-05b326bf6644', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '12', NULL, NULL, NULL, true, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.material_batches VALUES ('9e11a90a-097c-4db9-877a-126317c51a33', '7f759cf9-8b21-4728-87dc-f09559c7097d', '34', NULL, NULL, NULL, true, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.material_batches VALUES ('a698337d-3b5b-4350-91a7-e2b0de4058c4', '6c8965d3-df4c-4e32-867b-b2b3472150fd', '67', NULL, NULL, NULL, true, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.material_batches VALUES ('0425eda3-d47c-4643-b01c-e8c2a781919a', 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', '12', NULL, NULL, NULL, true, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.material_batches VALUES ('d97a369b-7904-4074-9791-4223894e7b9e', '24ff9447-757c-4b9d-b63e-8ad6078c41bd', 'BATCH-SAP-1', NULL, NULL, NULL, true, '2026-07-24 10:33:08.83673+05:30', '2026-07-24 10:33:08.83673+05:30');
INSERT INTO public.material_batches VALUES ('da107378-e7a8-4b1b-a320-7114f47975ae', '075d6ada-35be-4538-938b-014afd7fb91f', 'BATCH-2026C', NULL, NULL, NULL, true, '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.material_batches VALUES ('c2cc74bb-b041-4fd7-b41a-a18d0c6cbcd6', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'BATCH-2026D', NULL, NULL, NULL, true, '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.material_batches VALUES ('68a3f898-2761-4b2d-9110-d282e53e68fb', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'BATCH-202607', NULL, NULL, NULL, true, '2026-07-27 17:01:43.54838+05:30', '2026-07-27 17:01:43.54838+05:30');
INSERT INTO public.material_batches VALUES ('73ebc22d-1ab9-4180-ab6a-0fb6f66d4c43', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'BATCH-2026-07A', NULL, NULL, NULL, true, '2026-07-27 17:04:17.465577+05:30', '2026-07-27 17:04:17.465577+05:30');
INSERT INTO public.material_batches VALUES ('640dc877-39d3-48a7-8c2f-5e527e9607a6', '075d6ada-35be-4538-938b-014afd7fb91f', 'BATCH1002', NULL, NULL, NULL, true, '2026-07-28 11:01:59.791356+05:30', '2026-07-28 11:01:59.791356+05:30');
INSERT INTO public.material_batches VALUES ('76aa6f8c-5471-4057-843b-022817ebb255', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'BATCH1221', NULL, NULL, NULL, true, '2026-07-28 11:13:57.08775+05:30', '2026-07-28 11:13:57.08775+05:30');
INSERT INTO public.material_batches VALUES ('78b97b73-5a83-4f44-908e-cf73b986ebfa', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78', NULL, '2026-07-30', NULL, true, '2026-07-30 18:20:57.36292+05:30', '2026-07-30 18:20:57.36292+05:30');
INSERT INTO public.material_batches VALUES ('0c97b9d9-275c-4f5f-80f0-8a78df70d19e', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'MAT2233', NULL, '2026-07-30', NULL, true, '2026-07-31 03:50:05.463498+05:30', '2026-07-31 03:50:05.463498+05:30');
INSERT INTO public.material_batches VALUES ('bfeb7078-acff-4af1-a4bb-5bb6a056ab32', '075d6ada-35be-4538-938b-014afd7fb91f', '65', NULL, '2026-07-31', NULL, true, '2026-07-31 13:50:47.981497+05:30', '2026-07-31 13:50:47.981497+05:30');
INSERT INTO public.material_batches VALUES ('3f492e96-77a0-4cdd-869b-0e874ac7ba1f', '075d6ada-35be-4538-938b-014afd7fb91f', '87', NULL, '2026-07-31', NULL, true, '2026-07-31 13:53:37.131551+05:30', '2026-07-31 13:53:37.131551+05:30');
INSERT INTO public.material_batches VALUES ('d147cb2d-e739-48cf-84ba-1288c0c9e0a1', 'ad4982b7-3e25-4372-bf26-66420471fa41', 'MAT_001', NULL, '2026-07-31', NULL, true, '2026-07-31 17:02:17.857107+05:30', '2026-07-31 17:02:17.857107+05:30');
INSERT INTO public.material_batches VALUES ('fdd353cf-418c-4c11-9996-2a8e0f2e5f36', 'fc9f6936-d1a8-4073-9acf-b80a9ed52b09', 'MATRU', NULL, '2026-08-03', NULL, true, '2026-08-03 15:35:33.011613+05:30', '2026-08-03 15:35:33.011613+05:30');
INSERT INTO public.material_batches VALUES ('205b64cd-7d2b-4347-94eb-9cc35cbe3758', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'MAT-WW', NULL, '2026-08-05', NULL, true, '2026-08-05 15:16:16.275504+05:30', '2026-08-05 15:16:16.275504+05:30');


--
-- Data for Name: materials; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.materials VALUES ('ce42d575-a536-417a-9b0a-f949097eaec1', 'MAT-SB-10FT', 'Steel Beam 10ft', NULL, 'PC', NULL, false, false, true, '2026-07-15 16:33:26.268965+05:30', '2026-07-15 16:33:26.268965+05:30');
INSERT INTO public.materials VALUES ('7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', 'MAT-SG-BL', 'Safety Goggles - Blue', NULL, 'PR', NULL, false, false, true, '2026-07-15 16:33:26.270304+05:30', '2026-07-15 16:33:26.270304+05:30');
INSERT INTO public.materials VALUES ('bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', 'MAT-OIL-5W30', 'Synthetic Motor Oil 5W-30 (1 Qt)', NULL, 'L', NULL, true, false, true, '2026-07-15 16:33:26.272799+05:30', '2026-07-15 16:33:26.272799+05:30');
INSERT INTO public.materials VALUES ('69d0ae77-dbb1-438e-9351-8c27e9302bfd', 'MAT-WRENCH-10', 'Wrench 10mm', NULL, 'EA', NULL, false, false, true, '2026-07-15 17:44:44.491173+05:30', '2026-07-15 17:44:44.491173+05:30');
INSERT INTO public.materials VALUES ('126be7d1-ec60-4c2e-b624-ae4dc85a6380', 'MAT-PALLET-WD', 'Wooden Pallet 48x40', NULL, 'EA', NULL, false, false, true, '2026-07-15 17:44:44.492346+05:30', '2026-07-15 17:44:44.492346+05:30');
INSERT INTO public.materials VALUES ('6fc664c9-27ac-4658-ab5d-1d9a3937e2e0', 'MAT-SHRINK', 'Shrink Wrap Roll', NULL, 'RL', NULL, false, false, true, '2026-07-15 17:44:44.493451+05:30', '2026-07-15 17:44:44.493451+05:30');
INSERT INTO public.materials VALUES ('24ff9447-757c-4b9d-b63e-8ad6078c41bd', 'SKU-1784869388', 'SAP Generated Material SKU-1784869388', 'SAP Generated Material SKU-1784869388', 'UNIT', 'HARDWARE', true, false, true, '2026-07-24 10:33:08.83673+05:30', '2026-07-24 10:33:08.83673+05:30');
INSERT INTO public.materials VALUES ('ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'MAT-002', 'Standard Gear Assembly', 'Standard Gear Assembly', 'UNIT', 'HARDWARE', true, false, true, '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.materials VALUES ('7f759cf9-8b21-4728-87dc-f09559c7097d', 'MAT-GLOVES-L', 'Work Gloves - Large', NULL, 'PR', NULL, false, true, true, '2026-07-15 17:44:44.494581+05:30', '2026-07-28 12:23:33.015586+05:30');
INSERT INTO public.materials VALUES ('ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', 'Corrugated Box 10x10x10', NULL, 'EA', NULL, false, true, true, '2026-07-15 16:33:26.264686+05:30', '2026-07-28 12:40:53.982794+05:30');
INSERT INTO public.materials VALUES ('73105cfe-3d2e-4c6f-9adb-1dbbe070de28', 'MAT-CB-20', 'Corrugated Box 20x20x20', 'Corrugated Box 20x20x20', 'PC', NULL, false, true, true, '2026-07-27 17:03:06.534825+05:30', '2026-07-30 18:20:08.165243+05:30');
INSERT INTO public.materials VALUES ('ad4982b7-3e25-4372-bf26-66420471fa41', 'MAT-01', 'Steel rod', NULL, 'UNIT', 'FG', true, true, true, '2026-07-31 13:36:06.473561+05:30', '2026-07-31 17:02:17.857107+05:30');
INSERT INTO public.materials VALUES ('fc9f6936-d1a8-4073-9acf-b80a9ed52b09', 'MAT-TAPE-CL', 'Clear Packing Tape', NULL, 'RL', NULL, true, false, true, '2026-07-15 17:44:44.48763+05:30', '2026-08-03 15:35:33.011613+05:30');
INSERT INTO public.materials VALUES ('075d6ada-35be-4538-938b-014afd7fb91f', 'MAT-001', 'Widget Standard Type A', 'Widget Standard Type A', 'UNIT', 'HARDWARE', false, true, true, '2026-07-24 17:07:23.599252+05:30', '2026-08-05 15:19:20.25494+05:30');
INSERT INTO public.materials VALUES ('6c8965d3-df4c-4e32-867b-b2b3472150fd', 'MAT-LB-12V', 'Lithium Battery 12V', NULL, 'EA', NULL, false, true, true, '2026-07-15 16:33:26.271475+05:30', '2026-08-05 15:21:24.561811+05:30');


--
-- Data for Name: mfa_challenges; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: mfa_setup_tokens; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: movement_types; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.movement_types VALUES ('dd6ad59b-b747-43aa-adc5-5f97bd0d8787', 'WMSD-101', 'Goods Receipt', 'IN', 'GOODS_RECEIPT', true, '2026-07-15 15:53:28.562901+05:30', '2026-07-15 15:53:28.562901+05:30');
INSERT INTO public.movement_types VALUES ('57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', 'WMSD-201', 'Issue to Order', 'OUT', 'ISSUE', true, '2026-07-15 15:53:28.562901+05:30', '2026-07-15 15:53:28.562901+05:30');
INSERT INTO public.movement_types VALUES ('6c435c3e-7ec2-430b-9747-2b329a966b10', 'WMSD-122', 'Return Movement', 'IN', 'RETURN', true, '2026-07-15 15:53:28.562901+05:30', '2026-07-15 15:53:28.562901+05:30');
INSERT INTO public.movement_types VALUES ('2b5fa984-9dfa-4652-b797-40c826cee856', 'WMSD-311', 'Bin Transfer', 'TRANSFER', 'TRANSFER', true, '2026-07-15 15:53:28.562901+05:30', '2026-07-15 15:53:28.562901+05:30');
INSERT INTO public.movement_types VALUES ('3b4d065c-5f32-474b-8f7a-e71fad1706cd', 'WMSD-351', 'Plant Transfer', 'TRANSFER', 'TRANSFER', true, '2026-07-15 15:53:28.562901+05:30', '2026-07-15 15:53:28.562901+05:30');
INSERT INTO public.movement_types VALUES ('e75eb50c-203a-4671-b8bf-b1683cf79311', 'WMSD-561', 'Opening Balance', 'IN', 'OPENING', true, '2026-07-15 15:53:28.562901+05:30', '2026-07-15 15:53:28.562901+05:30');
INSERT INTO public.movement_types VALUES ('7894fd27-4d70-4885-abf2-06db1bc04bad', '101', 'Goods Receipt into Warehouse', 'INBOUND', NULL, true, '2026-07-15 16:33:26.273959+05:30', '2026-07-15 16:33:26.273959+05:30');
INSERT INTO public.movement_types VALUES ('41f477ff-d250-42a0-ac84-fe5de6af6dd0', '201', 'Goods Issue for Cost Center', 'OUTBOUND', NULL, true, '2026-07-15 16:33:26.276401+05:30', '2026-07-15 16:33:26.276401+05:30');
INSERT INTO public.movement_types VALUES ('d3dd8571-44d7-4233-9314-1355eaeb1761', '311', 'Transfer Posting between Bins', 'INTERNAL', NULL, true, '2026-07-15 16:33:26.277666+05:30', '2026-07-15 16:33:26.277666+05:30');
INSERT INTO public.movement_types VALUES ('d2018014-8af7-4912-832e-f940ec5c7465', '501', 'Receipt w/o PO', 'INBOUND', NULL, true, '2026-07-15 17:44:44.495671+05:30', '2026-07-15 17:44:44.495671+05:30');


--
-- Data for Name: org_units; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.org_units VALUES (1, 'Acme Manufacturing - NY', 'PLANT', NULL, '2026-07-15 16:28:55.060981+05:30', '2026-07-15 16:28:55.060981+05:30', 'PLANT-01');
INSERT INTO public.org_units VALUES (13, 'Acme Manufacturing - NY', 'PLANT', NULL, '2026-07-15 17:44:19.221193+05:30', '2026-07-15 17:44:19.221193+05:30', 'PLANT-NY');
INSERT INTO public.org_units VALUES (20, 'Pune Manufacturing Plant', 'PLANT', NULL, '2026-07-31 13:27:14.953618+05:30', '2026-07-31 13:27:14.953618+05:30', 'PTL-10');
INSERT INTO public.org_units VALUES (23, 'TAKEDA', 'PLANT', NULL, '2026-08-06 13:12:55.450831+05:30', '2026-08-06 13:12:55.450831+05:30', 'TAK');


--
-- Data for Name: password_reset_tokens; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.password_reset_tokens VALUES (1, 1, 'e32522bb76a2bb7a9e366d285ff5a46ccb0d974d475f59e54ce5fc9937adbf68', '2026-07-30 16:49:34.370828+05:30', '2026-07-30 16:22:48.431489+05:30', '2026-07-30 16:19:34.359647+05:30');


--
-- Data for Name: permissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.permissions VALUES (1, 1, 'view', 'org_units.view', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (2, 1, 'create', 'org_units.create', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (3, 1, 'update', 'org_units.update', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (4, 1, 'delete', 'org_units.delete', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (5, 2, 'view', 'email_templates.view', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (6, 2, 'create', 'email_templates.create', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (7, 2, 'update', 'email_templates.update', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (8, 2, 'delete', 'email_templates.delete', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (9, 3, 'view', 'auth_policy.view', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (10, 3, 'update', 'auth_policy.update', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (11, 4, 'manage', 'mfa.manage', NULL, '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (12, 5, 'access', 'mobile.access', 'Sign in to the mobile application (APK)', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (13, 6, 'view', 'mobile.asset.view', 'View assets in the mobile application', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (14, 6, 'scan', 'mobile.asset.scan', 'Scan RFID / barcodes for assets on mobile', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (15, 7, 'view', 'mobile.order.view', 'View physical orders in the mobile application', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (16, 7, 'execute', 'mobile.order.execute', 'Execute physical orders from mobile', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (17, 7, 'scan', 'mobile.order.scan', 'Scan assets during order execution on mobile', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.permissions VALUES (18, 8, 'view', 'users.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (19, 8, 'create', 'users.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (20, 8, 'update', 'users.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (21, 8, 'delete', 'users.delete', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (22, 9, 'view', 'warehouse.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (23, 9, 'create', 'warehouse.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (24, 9, 'update', 'warehouse.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (25, 9, 'activate', 'warehouse.activate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (26, 9, 'deactivate', 'warehouse.deactivate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (27, 10, 'view', 'storage_location.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (28, 10, 'create', 'storage_location.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (29, 10, 'update', 'storage_location.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (30, 10, 'activate', 'storage_location.activate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (31, 10, 'deactivate', 'storage_location.deactivate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (52, 15, 'view', 'storage_type.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (53, 15, 'create', 'storage_type.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (54, 15, 'update', 'storage_type.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (55, 15, 'activate', 'storage_type.activate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (56, 15, 'deactivate', 'storage_type.deactivate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (57, 16, 'view', 'bin.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (58, 16, 'create', 'bin.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (59, 16, 'update', 'bin.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (60, 16, 'activate', 'bin.activate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (61, 16, 'deactivate', 'bin.deactivate', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (62, 17, 'view', 'purchase_order.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (63, 17, 'create', 'purchase_order.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (64, 18, 'view', 'warehouse_ops.inventory.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (65, 18, 'export', 'warehouse_ops.inventory.export', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (66, 19, 'view', 'warehouse_ops.materials.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (67, 19, 'create', 'warehouse_ops.materials.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (68, 19, 'update', 'warehouse_ops.materials.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (69, 20, 'view', 'warehouse_ops.storage_units.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (70, 21, 'view', 'warehouse_ops.labels.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (71, 21, 'print', 'warehouse_ops.labels.print', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (72, 21, 'reprint', 'warehouse_ops.labels.reprint', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (73, 22, 'view', 'warehouse_ops.tasks.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (74, 22, 'scan', 'warehouse_ops.tasks.scan', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (75, 22, 'confirm', 'warehouse_ops.tasks.confirm', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (76, 23, 'view', 'warehouse_ops.physical_inventory.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (77, 23, 'count', 'warehouse_ops.physical_inventory.count', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (78, 23, 'verify', 'warehouse_ops.physical_inventory.verify', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (79, 24, 'view', 'roles.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (80, 24, 'create', 'roles.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (81, 24, 'update', 'roles.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (82, 24, 'delete', 'roles.delete', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (83, 25, 'view', 'permissions.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (84, 25, 'create', 'permissions.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (85, 25, 'update', 'permissions.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (86, 25, 'delete', 'permissions.delete', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (87, 26, 'view', 'settings.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (88, 26, 'create', 'settings.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (89, 26, 'update', 'settings.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (90, 26, 'delete', 'settings.delete', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (91, 27, 'view', 'features.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (92, 27, 'create', 'features.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (93, 27, 'update', 'features.update', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (94, 27, 'delete', 'features.delete', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (95, 28, 'view', 'approval.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (96, 28, 'act', 'approval.act', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (97, 28, 'manage', 'approval.manage', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (98, 29, 'view', 'task.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (99, 29, 'create', 'task.create', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (100, 29, 'assign', 'task.assign', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (101, 29, 'act', 'task.act', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (102, 29, 'close', 'task.close', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (103, 30, 'view', 'report.view', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (104, 30, 'export', 'report.export', NULL, '2026-07-15 15:53:28.484375+05:30');
INSERT INTO public.permissions VALUES (105, 9, 'delete', 'warehouse.delete', NULL, '2026-07-23 11:30:26.880832+05:30');
INSERT INTO public.permissions VALUES (106, 10, 'delete', 'storage_location.delete', NULL, '2026-07-23 11:30:26.880832+05:30');
INSERT INTO public.permissions VALUES (107, 16, 'delete', 'bin.delete', NULL, '2026-07-23 11:30:26.880832+05:30');
INSERT INTO public.permissions VALUES (108, 31, 'view', 'rack.view', NULL, '2026-08-06 12:12:43.482769+05:30');
INSERT INTO public.permissions VALUES (109, 31, 'create', 'rack.create', NULL, '2026-08-06 12:12:43.482769+05:30');
INSERT INTO public.permissions VALUES (110, 31, 'update', 'rack.update', NULL, '2026-08-06 12:12:43.482769+05:30');
INSERT INTO public.permissions VALUES (111, 31, 'delete', 'rack.delete', NULL, '2026-08-06 12:12:43.482769+05:30');
INSERT INTO public.permissions VALUES (112, 31, 'activate', 'rack.activate', NULL, '2026-08-06 12:12:43.482769+05:30');
INSERT INTO public.permissions VALUES (113, 31, 'deactivate', 'rack.deactivate', NULL, '2026-08-06 12:12:43.482769+05:30');


--
-- Data for Name: physical_inventory_documents; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: physical_inventory_items; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: physical_order_audit; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: physical_order_items; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: physical_orders; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: profit_center_masters; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: purchase_order_items; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: purchase_orders; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: racks; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.racks VALUES ('2c25005d-332a-4385-87a4-ef734d34e3cb', 'RACK-A01', 'Main Heavy Duty Rack A01', 'Test Rack A01', '9ce9b32f-3417-4f3d-9d21-8998c98ef991', true, '2026-08-06 12:13:02.270284+05:30', '2026-08-06 12:13:02.270284+05:30');
INSERT INTO public.racks VALUES ('fa655e1d-772c-465c-96b4-09334cff39dc', 'RACK-1', 'RACKNY', 'ok', '57f8a701-98f7-4102-98cf-c2b50d0c334a', true, '2026-08-06 12:54:29.516178+05:30', '2026-08-06 12:54:29.516178+05:30');
INSERT INTO public.racks VALUES ('4cb5fc6b-8323-4deb-9eef-111376c7fbac', 'RACK-1', 'Rackname', 'ok', 'e4dfe791-e609-4c87-8f11-c51c8f30c117', true, '2026-08-06 12:58:23.622927+05:30', '2026-08-06 12:58:23.622927+05:30');


--
-- Data for Name: rbac_audit_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.rbac_audit_logs VALUES (1, 1, 'role', 3, 'update', '{"name": "Operator", "description": "Access to mobile scanner tasks", "permission_ids": [], "org_unit_ids": []}', '{"name": "Operator", "description": "Access to mobile scanner tasks", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104], "org_unit_ids": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]}', '2026-07-17 15:04:04.176042+05:30');
INSERT INTO public.rbac_audit_logs VALUES (2, 1, 'role', 3, 'update', '{"name": "Operator", "description": "Access to mobile scanner tasks", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104], "org_unit_ids": [1, 7, 9, 10, 11, 13, 14, 15]}', '{"name": "Operator", "description": "Access to mobile scanner tasks", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104], "org_unit_ids": [13]}', '2026-07-23 11:57:39.956788+05:30');
INSERT INTO public.rbac_audit_logs VALUES (3, 1, 'role', 1, 'update', '{"name": "Warehouse Manager", "description": "Full access to warehouse operations", "permission_ids": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104], "org_unit_ids": []}', '{"name": "Warehouse Manager", "description": "Full access to warehouse operations", "permission_ids": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104], "org_unit_ids": [13]}', '2026-07-23 11:58:21.605628+05:30');
INSERT INTO public.rbac_audit_logs VALUES (4, 1, 'role', 2, 'update', '{"name": "Inventory Clerk", "description": "Access to inventory and materials", "permission_ids": [], "org_unit_ids": []}', '{"name": "Inventory Clerk", "description": "Access to inventory and materials", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 107], "org_unit_ids": [13]}', '2026-07-23 11:59:41.129374+05:30');
INSERT INTO public.rbac_audit_logs VALUES (5, 1, 'user', 4, 'update', '{"phone": "555-0103"}', '{"phone": "9011011070"}', '2026-07-31 04:15:15.574537+05:30');
INSERT INTO public.rbac_audit_logs VALUES (6, 1, 'user', 4, 'update', '{"phone": "9011011070"}', '{"phone": "9011011020"}', '2026-07-31 04:17:16.025091+05:30');
INSERT INTO public.rbac_audit_logs VALUES (7, 1, 'user', 5, 'create', 'null', '{"full_name": "shubham4", "username": "shubham32", "phone": "9000000211", "email": "shubham@wi.com", "role_id": 3, "role_name": "Operator", "org_unit_id": 1, "org_unit_name": "Acme Manufacturing - NY"}', '2026-07-31 04:18:18.337073+05:30');
INSERT INTO public.rbac_audit_logs VALUES (8, 1, 'user', 5, 'update', '{"phone": "9000000211"}', '{"phone": "9000000212"}', '2026-07-31 04:20:45.155522+05:30');
INSERT INTO public.rbac_audit_logs VALUES (9, 1, 'user', 4, 'update', '{"phone": "9011011020"}', '{"phone": "9011011070"}', '2026-07-31 04:21:57.704982+05:30');
INSERT INTO public.rbac_audit_logs VALUES (10, 1, 'user', 6, 'create', 'null', '{"full_name": "Rashi", "username": "Magar", "phone": "6745873456", "email": "rashi.magar@gmail.com", "role_id": 3, "role_name": "Operator", "org_unit_id": 13, "org_unit_name": "Acme Manufacturing - NY"}', '2026-07-31 13:37:58.518648+05:30');
INSERT INTO public.rbac_audit_logs VALUES (11, 1, 'user', 6, 'update', '{"full_name": "Rashi", "username": "Magar"}', '{"full_name": "Rashi Magar", "username": "Rashi"}', '2026-07-31 13:38:34.102213+05:30');
INSERT INTO public.rbac_audit_logs VALUES (12, 1, 'role', 4, 'create', 'null', '{"name": "Store Keeper", "description": null, "permission_ids": [57, 58, 59, 60, 61, 62, 63, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 107], "org_unit_ids": [1, 13, 16, 17, 18, 20]}', '2026-07-31 13:48:10.908352+05:30');
INSERT INTO public.rbac_audit_logs VALUES (13, 1, 'user', 6, 'update', '{"phone": "6745873456"}', '{"phone": "6745873455"}', '2026-07-31 16:23:19.871638+05:30');
INSERT INTO public.rbac_audit_logs VALUES (14, 1, 'role', 4, 'update', '{"name": "Store Keeper", "description": null, "permission_ids": [57, 58, 59, 60, 61, 62, 63, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 107], "org_unit_ids": [1, 13, 20]}', '{"name": "Store Keeper", "description": null, "permission_ids": [57, 58, 59, 60, 61, 62, 63, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 107], "org_unit_ids": [13]}', '2026-08-03 17:44:21.818537+05:30');
INSERT INTO public.rbac_audit_logs VALUES (15, 1, 'role', 2, 'update', '{"name": "Inventory Clerk", "description": "Access to inventory and materials", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 107], "org_unit_ids": [13]}', '{"name": "Inventory Clerk", "description": "Access to inventory and materials", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 27, 28, 29, 30, 31, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 106, 107], "org_unit_ids": [13]}', '2026-08-03 17:50:55.892116+05:30');
INSERT INTO public.rbac_audit_logs VALUES (16, 1, 'user', 1, 'update', '{"role_name": null, "phone": "10000001"}', '{"role_name": "Operator", "phone": "9011311233"}', '2026-08-03 17:51:42.017012+05:30');
INSERT INTO public.rbac_audit_logs VALUES (17, 1, 'role', 3, 'update', '{"name": "Operator", "description": "Access to mobile scanner tasks", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104], "org_unit_ids": [13]}', '{"name": "Operator", "description": "Access to mobile scanner tasks", "permission_ids": [1, 2, 3, 4, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107], "org_unit_ids": [13]}', '2026-08-03 17:53:21.002743+05:30');


--
-- Data for Name: rbac_company_permission_versions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.rbac_company_permission_versions VALUES (1, 16);


--
-- Data for Name: rbac_user_permission_versions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.rbac_user_permission_versions VALUES (1, 2);
INSERT INTO public.rbac_user_permission_versions VALUES (4, 4);
INSERT INTO public.rbac_user_permission_versions VALUES (5, 2);
INSERT INTO public.rbac_user_permission_versions VALUES (6, 2);
INSERT INTO public.rbac_user_permission_versions VALUES (3, 4);
INSERT INTO public.rbac_user_permission_versions VALUES (2, 3);


--
-- Data for Name: role_org_units; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.role_org_units VALUES (3, 13);
INSERT INTO public.role_org_units VALUES (1, 13);
INSERT INTO public.role_org_units VALUES (2, 13);
INSERT INTO public.role_org_units VALUES (4, 13);


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.role_permissions VALUES (1, 9);
INSERT INTO public.role_permissions VALUES (1, 25);
INSERT INTO public.role_permissions VALUES (1, 3);
INSERT INTO public.role_permissions VALUES (1, 52);
INSERT INTO public.role_permissions VALUES (1, 20);
INSERT INTO public.role_permissions VALUES (1, 17);
INSERT INTO public.role_permissions VALUES (1, 18);
INSERT INTO public.role_permissions VALUES (1, 64);
INSERT INTO public.role_permissions VALUES (1, 30);
INSERT INTO public.role_permissions VALUES (1, 65);
INSERT INTO public.role_permissions VALUES (1, 66);
INSERT INTO public.role_permissions VALUES (1, 67);
INSERT INTO public.role_permissions VALUES (1, 22);
INSERT INTO public.role_permissions VALUES (1, 68);
INSERT INTO public.role_permissions VALUES (1, 7);
INSERT INTO public.role_permissions VALUES (1, 5);
INSERT INTO public.role_permissions VALUES (1, 69);
INSERT INTO public.role_permissions VALUES (1, 58);
INSERT INTO public.role_permissions VALUES (1, 70);
INSERT INTO public.role_permissions VALUES (1, 71);
INSERT INTO public.role_permissions VALUES (1, 27);
INSERT INTO public.role_permissions VALUES (1, 72);
INSERT INTO public.role_permissions VALUES (1, 15);
INSERT INTO public.role_permissions VALUES (1, 73);
INSERT INTO public.role_permissions VALUES (1, 4);
INSERT INTO public.role_permissions VALUES (1, 74);
INSERT INTO public.role_permissions VALUES (1, 60);
INSERT INTO public.role_permissions VALUES (1, 75);
INSERT INTO public.role_permissions VALUES (1, 53);
INSERT INTO public.role_permissions VALUES (1, 14);
INSERT INTO public.role_permissions VALUES (1, 61);
INSERT INTO public.role_permissions VALUES (1, 76);
INSERT INTO public.role_permissions VALUES (1, 77);
INSERT INTO public.role_permissions VALUES (1, 23);
INSERT INTO public.role_permissions VALUES (1, 78);
INSERT INTO public.role_permissions VALUES (1, 79);
INSERT INTO public.role_permissions VALUES (1, 31);
INSERT INTO public.role_permissions VALUES (1, 2);
INSERT INTO public.role_permissions VALUES (1, 80);
INSERT INTO public.role_permissions VALUES (1, 81);
INSERT INTO public.role_permissions VALUES (1, 82);
INSERT INTO public.role_permissions VALUES (1, 83);
INSERT INTO public.role_permissions VALUES (1, 84);
INSERT INTO public.role_permissions VALUES (1, 13);
INSERT INTO public.role_permissions VALUES (1, 85);
INSERT INTO public.role_permissions VALUES (1, 86);
INSERT INTO public.role_permissions VALUES (1, 87);
INSERT INTO public.role_permissions VALUES (1, 19);
INSERT INTO public.role_permissions VALUES (1, 88);
INSERT INTO public.role_permissions VALUES (1, 89);
INSERT INTO public.role_permissions VALUES (1, 90);
INSERT INTO public.role_permissions VALUES (1, 91);
INSERT INTO public.role_permissions VALUES (1, 92);
INSERT INTO public.role_permissions VALUES (1, 54);
INSERT INTO public.role_permissions VALUES (1, 93);
INSERT INTO public.role_permissions VALUES (1, 94);
INSERT INTO public.role_permissions VALUES (1, 28);
INSERT INTO public.role_permissions VALUES (1, 95);
INSERT INTO public.role_permissions VALUES (1, 24);
INSERT INTO public.role_permissions VALUES (1, 96);
INSERT INTO public.role_permissions VALUES (1, 11);
INSERT INTO public.role_permissions VALUES (1, 97);
INSERT INTO public.role_permissions VALUES (1, 98);
INSERT INTO public.role_permissions VALUES (1, 99);
INSERT INTO public.role_permissions VALUES (1, 1);
INSERT INTO public.role_permissions VALUES (1, 57);
INSERT INTO public.role_permissions VALUES (1, 29);
INSERT INTO public.role_permissions VALUES (1, 100);
INSERT INTO public.role_permissions VALUES (1, 101);
INSERT INTO public.role_permissions VALUES (1, 102);
INSERT INTO public.role_permissions VALUES (1, 103);
INSERT INTO public.role_permissions VALUES (1, 104);
INSERT INTO public.role_permissions VALUES (1, 26);
INSERT INTO public.role_permissions VALUES (1, 21);
INSERT INTO public.role_permissions VALUES (1, 16);
INSERT INTO public.role_permissions VALUES (1, 59);
INSERT INTO public.role_permissions VALUES (1, 55);
INSERT INTO public.role_permissions VALUES (1, 6);
INSERT INTO public.role_permissions VALUES (1, 10);
INSERT INTO public.role_permissions VALUES (1, 62);
INSERT INTO public.role_permissions VALUES (1, 56);
INSERT INTO public.role_permissions VALUES (1, 12);
INSERT INTO public.role_permissions VALUES (1, 8);
INSERT INTO public.role_permissions VALUES (1, 63);
INSERT INTO public.role_permissions VALUES (3, 78);
INSERT INTO public.role_permissions VALUES (3, 94);
INSERT INTO public.role_permissions VALUES (3, 57);
INSERT INTO public.role_permissions VALUES (3, 93);
INSERT INTO public.role_permissions VALUES (3, 69);
INSERT INTO public.role_permissions VALUES (3, 97);
INSERT INTO public.role_permissions VALUES (3, 102);
INSERT INTO public.role_permissions VALUES (3, 99);
INSERT INTO public.role_permissions VALUES (3, 79);
INSERT INTO public.role_permissions VALUES (3, 72);
INSERT INTO public.role_permissions VALUES (3, 28);
INSERT INTO public.role_permissions VALUES (3, 55);
INSERT INTO public.role_permissions VALUES (3, 52);
INSERT INTO public.role_permissions VALUES (3, 63);
INSERT INTO public.role_permissions VALUES (3, 19);
INSERT INTO public.role_permissions VALUES (3, 4);
INSERT INTO public.role_permissions VALUES (3, 58);
INSERT INTO public.role_permissions VALUES (3, 54);
INSERT INTO public.role_permissions VALUES (3, 62);
INSERT INTO public.role_permissions VALUES (3, 75);
INSERT INTO public.role_permissions VALUES (3, 18);
INSERT INTO public.role_permissions VALUES (3, 64);
INSERT INTO public.role_permissions VALUES (3, 3);
INSERT INTO public.role_permissions VALUES (3, 31);
INSERT INTO public.role_permissions VALUES (3, 27);
INSERT INTO public.role_permissions VALUES (3, 30);
INSERT INTO public.role_permissions VALUES (3, 98);
INSERT INTO public.role_permissions VALUES (3, 89);
INSERT INTO public.role_permissions VALUES (3, 25);
INSERT INTO public.role_permissions VALUES (3, 1);
INSERT INTO public.role_permissions VALUES (3, 83);
INSERT INTO public.role_permissions VALUES (3, 56);
INSERT INTO public.role_permissions VALUES (3, 29);
INSERT INTO public.role_permissions VALUES (3, 87);
INSERT INTO public.role_permissions VALUES (3, 23);
INSERT INTO public.role_permissions VALUES (3, 90);
INSERT INTO public.role_permissions VALUES (3, 85);
INSERT INTO public.role_permissions VALUES (3, 77);
INSERT INTO public.role_permissions VALUES (3, 67);
INSERT INTO public.role_permissions VALUES (3, 74);
INSERT INTO public.role_permissions VALUES (3, 60);
INSERT INTO public.role_permissions VALUES (3, 21);
INSERT INTO public.role_permissions VALUES (3, 61);
INSERT INTO public.role_permissions VALUES (3, 59);
INSERT INTO public.role_permissions VALUES (3, 80);
INSERT INTO public.role_permissions VALUES (3, 76);
INSERT INTO public.role_permissions VALUES (3, 26);
INSERT INTO public.role_permissions VALUES (3, 70);
INSERT INTO public.role_permissions VALUES (3, 84);
INSERT INTO public.role_permissions VALUES (3, 92);
INSERT INTO public.role_permissions VALUES (3, 104);
INSERT INTO public.role_permissions VALUES (3, 66);
INSERT INTO public.role_permissions VALUES (3, 65);
INSERT INTO public.role_permissions VALUES (3, 100);
INSERT INTO public.role_permissions VALUES (3, 22);
INSERT INTO public.role_permissions VALUES (3, 95);
INSERT INTO public.role_permissions VALUES (3, 86);
INSERT INTO public.role_permissions VALUES (3, 24);
INSERT INTO public.role_permissions VALUES (3, 20);
INSERT INTO public.role_permissions VALUES (3, 71);
INSERT INTO public.role_permissions VALUES (3, 96);
INSERT INTO public.role_permissions VALUES (3, 81);
INSERT INTO public.role_permissions VALUES (3, 82);
INSERT INTO public.role_permissions VALUES (3, 88);
INSERT INTO public.role_permissions VALUES (3, 53);
INSERT INTO public.role_permissions VALUES (3, 2);
INSERT INTO public.role_permissions VALUES (3, 101);
INSERT INTO public.role_permissions VALUES (3, 91);
INSERT INTO public.role_permissions VALUES (3, 68);
INSERT INTO public.role_permissions VALUES (3, 73);
INSERT INTO public.role_permissions VALUES (3, 103);
INSERT INTO public.role_permissions VALUES (2, 19);
INSERT INTO public.role_permissions VALUES (2, 68);
INSERT INTO public.role_permissions VALUES (2, 107);
INSERT INTO public.role_permissions VALUES (2, 59);
INSERT INTO public.role_permissions VALUES (2, 60);
INSERT INTO public.role_permissions VALUES (2, 74);
INSERT INTO public.role_permissions VALUES (2, 18);
INSERT INTO public.role_permissions VALUES (2, 80);
INSERT INTO public.role_permissions VALUES (2, 4);
INSERT INTO public.role_permissions VALUES (2, 81);
INSERT INTO public.role_permissions VALUES (2, 67);
INSERT INTO public.role_permissions VALUES (2, 3);
INSERT INTO public.role_permissions VALUES (2, 76);
INSERT INTO public.role_permissions VALUES (2, 71);
INSERT INTO public.role_permissions VALUES (2, 62);
INSERT INTO public.role_permissions VALUES (2, 70);
INSERT INTO public.role_permissions VALUES (2, 69);
INSERT INTO public.role_permissions VALUES (2, 78);
INSERT INTO public.role_permissions VALUES (2, 1);
INSERT INTO public.role_permissions VALUES (2, 77);
INSERT INTO public.role_permissions VALUES (2, 21);
INSERT INTO public.role_permissions VALUES (2, 79);
INSERT INTO public.role_permissions VALUES (2, 58);
INSERT INTO public.role_permissions VALUES (2, 63);
INSERT INTO public.role_permissions VALUES (2, 73);
INSERT INTO public.role_permissions VALUES (2, 61);
INSERT INTO public.role_permissions VALUES (2, 85);
INSERT INTO public.role_permissions VALUES (2, 2);
INSERT INTO public.role_permissions VALUES (2, 75);
INSERT INTO public.role_permissions VALUES (2, 66);
INSERT INTO public.role_permissions VALUES (2, 72);
INSERT INTO public.role_permissions VALUES (2, 86);
INSERT INTO public.role_permissions VALUES (2, 84);
INSERT INTO public.role_permissions VALUES (2, 83);
INSERT INTO public.role_permissions VALUES (2, 64);
INSERT INTO public.role_permissions VALUES (2, 20);
INSERT INTO public.role_permissions VALUES (2, 57);
INSERT INTO public.role_permissions VALUES (2, 82);
INSERT INTO public.role_permissions VALUES (2, 65);
INSERT INTO public.role_permissions VALUES (4, 104);
INSERT INTO public.role_permissions VALUES (4, 91);
INSERT INTO public.role_permissions VALUES (4, 60);
INSERT INTO public.role_permissions VALUES (4, 62);
INSERT INTO public.role_permissions VALUES (4, 92);
INSERT INTO public.role_permissions VALUES (4, 102);
INSERT INTO public.role_permissions VALUES (4, 94);
INSERT INTO public.role_permissions VALUES (4, 100);
INSERT INTO public.role_permissions VALUES (4, 98);
INSERT INTO public.role_permissions VALUES (4, 99);
INSERT INTO public.role_permissions VALUES (4, 101);
INSERT INTO public.role_permissions VALUES (4, 59);
INSERT INTO public.role_permissions VALUES (4, 95);
INSERT INTO public.role_permissions VALUES (4, 61);
INSERT INTO public.role_permissions VALUES (4, 58);
INSERT INTO public.role_permissions VALUES (4, 97);
INSERT INTO public.role_permissions VALUES (4, 63);
INSERT INTO public.role_permissions VALUES (4, 107);
INSERT INTO public.role_permissions VALUES (4, 96);
INSERT INTO public.role_permissions VALUES (4, 57);
INSERT INTO public.role_permissions VALUES (4, 103);
INSERT INTO public.role_permissions VALUES (4, 93);
INSERT INTO public.role_permissions VALUES (2, 87);
INSERT INTO public.role_permissions VALUES (2, 30);
INSERT INTO public.role_permissions VALUES (2, 98);
INSERT INTO public.role_permissions VALUES (2, 94);
INSERT INTO public.role_permissions VALUES (2, 88);
INSERT INTO public.role_permissions VALUES (2, 28);
INSERT INTO public.role_permissions VALUES (2, 99);
INSERT INTO public.role_permissions VALUES (2, 89);
INSERT INTO public.role_permissions VALUES (2, 100);
INSERT INTO public.role_permissions VALUES (2, 31);
INSERT INTO public.role_permissions VALUES (2, 90);
INSERT INTO public.role_permissions VALUES (2, 101);
INSERT INTO public.role_permissions VALUES (2, 27);
INSERT INTO public.role_permissions VALUES (2, 29);
INSERT INTO public.role_permissions VALUES (2, 91);
INSERT INTO public.role_permissions VALUES (2, 102);
INSERT INTO public.role_permissions VALUES (2, 106);
INSERT INTO public.role_permissions VALUES (2, 103);
INSERT INTO public.role_permissions VALUES (2, 92);
INSERT INTO public.role_permissions VALUES (2, 52);
INSERT INTO public.role_permissions VALUES (2, 104);
INSERT INTO public.role_permissions VALUES (2, 93);
INSERT INTO public.role_permissions VALUES (2, 53);
INSERT INTO public.role_permissions VALUES (2, 54);
INSERT INTO public.role_permissions VALUES (2, 95);
INSERT INTO public.role_permissions VALUES (2, 55);
INSERT INTO public.role_permissions VALUES (2, 96);
INSERT INTO public.role_permissions VALUES (2, 56);
INSERT INTO public.role_permissions VALUES (2, 97);
INSERT INTO public.role_permissions VALUES (3, 107);
INSERT INTO public.role_permissions VALUES (3, 106);
INSERT INTO public.role_permissions VALUES (3, 105);


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.roles VALUES (1, 'Warehouse Manager', 'Full access to warehouse operations', '2026-07-15 17:44:19.233717+05:30');
INSERT INTO public.roles VALUES (2, 'Inventory Clerk', 'Access to inventory and materials', '2026-07-15 17:44:19.253403+05:30');
INSERT INTO public.roles VALUES (3, 'Operator', 'Access to mobile scanner tasks', '2026-07-15 17:44:19.254997+05:30');
INSERT INTO public.roles VALUES (4, 'Store Keeper', NULL, '2026-07-31 13:48:10.908352+05:30');


--
-- Data for Name: settings; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.settings VALUES (1, 'warehouse.labels.default_technology', 'RFID', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (2, 'warehouse.labels.barcode.symbology', 'CODE128', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (4, 'warehouse.labels.barcode.bar_height', '42.0', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (5, 'warehouse.labels.barcode.include_human_readable', 'true', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (6, 'warehouse.labels.qr.box_size', '8', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (7, 'warehouse.labels.qr.border', '4', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (8, 'warehouse.labels.qr.error_correction', 'Q', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (12, 'warehouse.labels.reprint_policy.scanner_code', 'KEEP_SAME_CODE', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (13, 'warehouse.labels.reprint_policy.rfid', 'REPLACE_WITH_NEW_CODE', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (3, 'warehouse.labels.barcode.bar_width', '1.0', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (14, 'password.min_length', '8', '2026-07-17 18:03:16.800541+05:30');
INSERT INTO public.settings VALUES (15, 'password.require_uppercase', 'true', '2026-07-17 18:03:16.800541+05:30');
INSERT INTO public.settings VALUES (16, 'password.require_lowercase', 'true', '2026-07-17 18:03:16.800541+05:30');
INSERT INTO public.settings VALUES (17, 'password.require_digit', 'true', '2026-07-17 18:03:16.800541+05:30');
INSERT INTO public.settings VALUES (18, 'password.require_special', 'true', '2026-07-17 18:03:16.800541+05:30');
INSERT INTO public.settings VALUES (19, 'password.max_age_days', '90', '2026-07-17 18:03:16.800541+05:30');
INSERT INTO public.settings VALUES (11, 'warehouse.labels.print_format', 'QR_ONLY', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (9, 'warehouse.labels.size.width_mm', '50.0', '2026-07-17 18:02:13.089126+05:30');
INSERT INTO public.settings VALUES (10, 'warehouse.labels.size.height_mm', '26.0', '2026-07-17 18:02:13.089126+05:30');


--
-- Data for Name: storage_locations; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.storage_locations VALUES ('9ce9b32f-3417-4f3d-9d21-8998c98ef991', 'SL-RECV', 'Receiving Zone', NULL, '150d97b4-87e8-4f4d-bb26-75cb589881e6', true, '2026-07-15 16:28:55.286432+05:30', '2026-07-15 16:28:55.286432+05:30');
INSERT INTO public.storage_locations VALUES ('2b4c31cd-c419-41e2-a450-c7d80075f6b9', 'SL-PICK', 'Picking Zone', NULL, '150d97b4-87e8-4f4d-bb26-75cb589881e6', true, '2026-07-15 16:28:55.328796+05:30', '2026-07-15 16:28:55.328796+05:30');
INSERT INTO public.storage_locations VALUES ('efd34ca4-d734-4ae9-a45e-df4fe22bc599', 'SL-COLD', 'Cold Storage', NULL, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', true, '2026-07-15 17:44:19.966541+05:30', '2026-07-15 17:44:19.966541+05:30');
INSERT INTO public.storage_locations VALUES ('e4dfe791-e609-4c87-8f11-c51c8f30c117', 'WWIL-2333', 'WIND', 'OK', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', true, '2026-07-22 14:30:28.221839+05:30', '2026-07-22 14:30:28.221839+05:30');
INSERT INTO public.storage_locations VALUES ('3d2b6147-b176-4aff-bcd9-6e6ed83a62c5', 'SL-BULK', 'Bulk Storage', 'ok', '150d97b4-87e8-4f4d-bb26-75cb589881e6', true, '2026-07-15 17:44:19.963216+05:30', '2026-07-23 12:12:25.560719+05:30');
INSERT INTO public.storage_locations VALUES ('57f8a701-98f7-4102-98cf-c2b50d0c334a', 'SSQQ', 'aww', 'qwww', '81c1a3c5-4830-474a-b409-60a50398cf7b', true, '2026-07-31 15:37:06.100842+05:30', '2026-07-31 15:37:06.100842+05:30');


--
-- Data for Name: storage_units; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.storage_units VALUES ('15eafff4-d6bd-4c0d-a945-7840550c795e', '89', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.storage_units VALUES ('e5bfa63a-e4cf-44de-8ad6-186422cae69a', '98', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.storage_units VALUES ('93bbf80b-a853-4c67-a504-21775bed89e2', '12', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.storage_units VALUES ('2abf1142-e8c9-4284-9cb6-ed57eca0101e', '65', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.storage_units VALUES ('e9c17ec2-b866-4fe2-9c15-5fccbf0496fc', '87', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.storage_units VALUES ('f8a505f5-2db5-489b-a7ad-f04a2eab7bf0', '32', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.storage_units VALUES ('7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', '23', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'STORED', false, '2026-07-22', '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:06:29.27972+05:30');
INSERT INTO public.storage_units VALUES ('af94b40b-0c4d-4dc4-a702-a17dcc89585b', 'SU-SAP-001', 'PALLET', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, 'CREATED', false, NULL, '2026-07-24 10:33:08.83673+05:30', '2026-07-24 10:33:08.83673+05:30');
INSERT INTO public.storage_units VALUES ('c44aa0ae-6c9d-483c-b347-54af88dcf12c', 'SU-009990', 'PALLET', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, 'CREATED', false, NULL, '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.storage_units VALUES ('4f01c551-cce7-4939-8e47-4e61b30f0af1', 'SU-009991', 'PALLET', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, 'CREATED', false, NULL, '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.storage_units VALUES ('f0de9171-00ce-4e59-8b56-35320cb6c6f4', 'SU-900881', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-27 17:04:17.465577+05:30', '2026-07-27 17:04:17.465577+05:30');
INSERT INTO public.storage_units VALUES ('38727ad9-6d1e-489d-8929-24a0bade9e08', 'WHHW', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-28 08:25:15.778815+05:30', '2026-07-28 08:25:15.778815+05:30');
INSERT INTO public.storage_units VALUES ('6feb2811-abca-44eb-af03-4b3b9e67cbb1', '67', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'STORED', false, '2026-07-30', '2026-07-30 18:20:57.36292+05:30', '2026-07-30 18:22:21.151593+05:30');
INSERT INTO public.storage_units VALUES ('d3ea31c4-f506-404b-9237-689733a096ca', 'OK', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'STORED', false, '2026-07-31', '2026-07-28 12:40:53.982794+05:30', '2026-07-31 04:57:58.782537+05:30');
INSERT INTO public.storage_units VALUES ('7139042e-ed6c-49f3-a374-eff2cf2b9bef', '09', 'PALLET', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, 'CREATED', false, NULL, '2026-07-31 13:50:47.981497+05:30', '2026-07-31 13:50:47.981497+05:30');
INSERT INTO public.storage_units VALUES ('37922de8-31fa-4ecc-ab68-75a32e6dc81b', '99', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CREATED', false, NULL, '2026-07-31 13:53:37.131551+05:30', '2026-07-31 13:53:37.131551+05:30');
INSERT INTO public.storage_units VALUES ('8d1d9535-af32-4ea5-b758-e1ab88c50559', '34', 'PALLET', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'STORED', false, '2026-08-04', '2026-08-03 14:20:24.55306+05:30', '2026-08-04 18:47:36.629278+05:30');


--
-- Data for Name: suppliers; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.suppliers VALUES ('16fb0f77-89d5-4411-9a84-221ff32b4531', 'SUP-GL', 'Global Logistics', NULL, true, '2026-07-15 16:33:26.257918+05:30', '2026-07-15 16:33:26.257918+05:30');
INSERT INTO public.suppliers VALUES ('b08007ec-2d37-4d23-830f-41f7fd8e765e', 'SUP-ACME', 'Acme Industries', NULL, true, '2026-07-15 16:33:26.26247+05:30', '2026-07-15 16:33:26.26247+05:30');
INSERT INTO public.suppliers VALUES ('16d8b0a4-ad36-408c-bc8f-636c4748dc4a', 'SUP-ULINE', 'U-Line Supply', NULL, true, '2026-07-15 16:33:26.263637+05:30', '2026-07-15 16:33:26.263637+05:30');
INSERT INTO public.suppliers VALUES ('52fd9f7d-487f-4873-90de-aed677aff823', 'SUP-TECH', 'Tech Parts Inc', NULL, true, '2026-07-15 17:44:44.483083+05:30', '2026-07-15 17:44:44.483083+05:30');
INSERT INTO public.suppliers VALUES ('82472996-22fa-4627-bde4-c00984c608b7', 'SUP-CHEM', 'Chemical Solutions', NULL, true, '2026-07-15 17:44:44.486268+05:30', '2026-07-15 17:44:44.486268+05:30');


--
-- Data for Name: tag_color_masters; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.tag_color_masters VALUES (1, 'RED', 'Red', '#E1242A', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (2, 'BLUE', 'Blue', '#2563EB', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (3, 'GREEN', 'Green', '#16A34A', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (4, 'YELLOW', 'Yellow', '#EAB308', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (5, 'ORANGE', 'Orange', '#EA580C', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (6, 'PURPLE', 'Purple', '#9333EA', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (7, 'BLACK', 'Black', '#171717', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');
INSERT INTO public.tag_color_masters VALUES (8, 'WHITE', 'White', '#F5F5F5', true, '2026-07-14 19:01:35.920556+05:30', '2026-07-14 19:01:35.920556+05:30');


--
-- Data for Name: task_audit_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: task_comments; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: user_mfa; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: user_org_units; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.user_org_units VALUES (2, 2, 13, '2026-07-15 17:44:19.495978+05:30');
INSERT INTO public.user_org_units VALUES (3, 3, 13, '2026-07-15 17:44:19.730692+05:30');
INSERT INTO public.user_org_units VALUES (12, 6, 13, '2026-07-31 16:23:19.871638+05:30');
INSERT INTO public.user_org_units VALUES (13, 1, 13, '2026-08-03 17:51:42.017012+05:30');
INSERT INTO public.user_org_units VALUES (14, 5, 13, '2026-08-03 17:52:16.476942+05:30');
INSERT INTO public.user_org_units VALUES (15, 4, 13, '2026-08-03 17:52:27.346804+05:30');


--
-- Data for Name: user_roles; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.user_roles VALUES (2, 1);
INSERT INTO public.user_roles VALUES (3, 2);
INSERT INTO public.user_roles VALUES (4, 3);
INSERT INTO public.user_roles VALUES (5, 3);
INSERT INTO public.user_roles VALUES (6, 3);
INSERT INTO public.user_roles VALUES (1, 3);


--
-- Data for Name: user_sessions; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.user_sessions VALUES (1, 1, 'bf262dab-3983-4689-897f-c7a1af80fad4', '2026-07-22 16:38:36.365877+05:30', '2026-07-15 17:23:16.062546+05:30', '2026-07-15 16:38:36.101184+05:30', '2026-07-15 16:52:03.644349+05:30');
INSERT INTO public.user_sessions VALUES (6, 1, 'a7e6411a-42c1-4ae5-a9ac-6a345eca4fb2', '2026-07-22 17:23:22.346729+05:30', '2026-07-15 17:38:15.137003+05:30', '2026-07-15 17:23:22.092513+05:30', '2026-07-15 17:24:15.623281+05:30');
INSERT INTO public.user_sessions VALUES (8, 2, 'eccf9e0f-6c18-4ad4-9706-e38bd07016f9', '2026-07-22 17:48:19.335948+05:30', NULL, '2026-07-15 17:48:19.079649+05:30', '2026-07-15 17:48:19.34449+05:30');
INSERT INTO public.user_sessions VALUES (9, 2, '62c9d8bd-1171-4f7c-8722-8f1c803de0a7', '2026-07-22 17:54:23.256455+05:30', NULL, '2026-07-15 17:54:22.998246+05:30', '2026-07-15 17:54:23.262802+05:30');
INSERT INTO public.user_sessions VALUES (7, 1, '9d966988-9c74-46ad-8ebc-04a1318925a8', '2026-07-22 17:38:21.63409+05:30', '2026-07-15 18:29:24.692752+05:30', '2026-07-15 17:38:21.375901+05:30', '2026-07-15 17:56:19.565899+05:30');
INSERT INTO public.user_sessions VALUES (17, 1, 'bc67f847-4ff1-48d7-a591-e000b994d7c6', '2026-07-23 11:31:18.362627+05:30', NULL, '2026-07-16 11:31:18.122795+05:30', '2026-07-16 11:31:18.366552+05:30');
INSERT INTO public.user_sessions VALUES (18, 1, 'b45fa1af-4424-4d73-938a-5f1a231e6fd7', '2026-07-23 12:02:23.812367+05:30', '2026-07-16 12:44:55.170708+05:30', '2026-07-16 12:02:23.553516+05:30', '2026-07-16 12:27:38.112396+05:30');
INSERT INTO public.user_sessions VALUES (35, 4, '03b2e668-4b3a-4213-b7e4-1f2566a3db95', '2026-07-27 12:14:08.868771+05:30', '2026-07-20 12:25:52.498404+05:30', '2026-07-20 12:14:08.59068+05:30', '2026-07-20 12:14:32.452057+05:30');
INSERT INTO public.user_sessions VALUES (31, 1, '27f888df-6a99-4cca-98c0-0b01f422c173', '2026-07-27 10:24:05.222104+05:30', NULL, '2026-07-20 10:24:04.947047+05:30', '2026-07-20 10:24:05.63904+05:30');
INSERT INTO public.user_sessions VALUES (23, 1, '55ba4e5a-aebd-4f9a-9160-c42e46025906', '2026-07-24 14:47:25.128827+05:30', NULL, '2026-07-17 14:47:24.876582+05:30', '2026-07-17 14:54:35.071967+05:30');
INSERT INTO public.user_sessions VALUES (25, 1, '58cde070-a899-4083-bace-dfcd7bb65166', '2026-07-24 14:55:29.757831+05:30', NULL, '2026-07-17 14:55:29.50408+05:30', '2026-07-17 15:04:04.263358+05:30');
INSERT INTO public.user_sessions VALUES (47, 4, '8567c091-3d82-428b-b5cb-df21926f1e58', '2026-07-28 12:29:17.437079+05:30', '2026-07-21 14:24:47.419818+05:30', '2026-07-21 12:29:17.185188+05:30', '2026-07-21 12:55:57.995463+05:30');
INSERT INTO public.user_sessions VALUES (16, 1, '54c73621-b154-4a6d-9cbd-e75e3091f212', '2026-07-23 11:28:18.855685+05:30', '2026-07-16 12:02:19.1658+05:30', '2026-07-16 11:28:18.601419+05:30', '2026-07-16 11:45:54.230165+05:30');
INSERT INTO public.user_sessions VALUES (58, 1, 'a244cf06-9ec1-43cb-8849-6c294637dec8', '2026-07-29 12:35:36.713838+05:30', '2026-07-22 14:29:08.728461+05:30', '2026-07-22 12:35:36.456725+05:30', '2026-07-22 12:49:55.063121+05:30');
INSERT INTO public.user_sessions VALUES (32, 4, '85b0c7a6-222c-4cdc-824b-260fc57d2b4f', '2026-07-27 10:24:55.857056+05:30', '2026-07-20 10:45:04.806944+05:30', '2026-07-20 10:24:55.596726+05:30', '2026-07-20 10:33:31.741805+05:30');
INSERT INTO public.user_sessions VALUES (19, 1, 'dca62a73-13a1-406b-a6d1-6d83c14afc31', '2026-07-23 17:50:40.598082+05:30', '2026-07-16 18:40:43.849904+05:30', '2026-07-16 17:50:40.342453+05:30', '2026-07-16 17:55:43.679728+05:30');
INSERT INTO public.user_sessions VALUES (29, 1, 'd42045bd-8c2b-4d60-8ad5-b13bae1aa42b', '2026-07-24 16:17:29.19525+05:30', '2026-07-17 16:42:06.590967+05:30', '2026-07-17 16:17:28.941765+05:30', '2026-07-17 16:17:29.464272+05:30');
INSERT INTO public.user_sessions VALUES (22, 1, '7be3206f-8680-4a00-8b63-279039d6dbc4', '2026-07-24 10:10:15.0608+05:30', '2026-07-17 10:38:55.588775+05:30', '2026-07-17 10:10:14.805739+05:30', '2026-07-17 10:12:55.249965+05:30');
INSERT INTO public.user_sessions VALUES (28, 1, 'ac021159-1b50-4491-b924-f7e513ed3787', '2026-07-24 15:56:39.000594+05:30', '2026-07-17 16:11:58.668+05:30', '2026-07-17 15:56:38.744504+05:30', '2026-07-17 15:58:16.609928+05:30');
INSERT INTO public.user_sessions VALUES (26, 4, '64e88b0f-01ec-4a89-a9b3-5f704eb98b11', '2026-07-24 15:06:11.77488+05:30', '2026-07-17 15:56:21.710007+05:30', '2026-07-17 15:06:11.5213+05:30', '2026-07-17 15:06:26.699122+05:30');
INSERT INTO public.user_sessions VALUES (30, 1, 'aef018a5-2932-413a-9182-5aec87a74eeb', '2026-07-24 17:56:25.56382+05:30', '2026-07-17 19:17:08.120435+05:30', '2026-07-17 17:56:25.311679+05:30', '2026-07-17 18:05:27.213981+05:30');
INSERT INTO public.user_sessions VALUES (21, 1, 'aa8bbb07-c85f-4916-acc0-51581e4bf401', '2026-07-24 09:39:31.341347+05:30', '2026-07-17 10:10:06.988133+05:30', '2026-07-17 09:39:31.094816+05:30', '2026-07-17 09:44:28.498802+05:30');
INSERT INTO public.user_sessions VALUES (2, 1, '099cf42f-46e7-4b3f-8976-cd80426e79ab', '2026-07-22 17:20:10.112097+05:30', NULL, '2026-07-15 17:20:09.864281+05:30', '2026-07-15 17:20:10.280717+05:30');
INSERT INTO public.user_sessions VALUES (3, 1, '433896ac-7919-4c96-b139-577737616807', '2026-07-22 17:20:51.664168+05:30', NULL, '2026-07-15 17:20:51.2988+05:30', '2026-07-15 17:20:51.669822+05:30');
INSERT INTO public.user_sessions VALUES (4, 1, 'f41d6f64-7b19-491e-a487-9de1d219b885', '2026-07-22 17:21:51.325643+05:30', NULL, '2026-07-15 17:21:51.029404+05:30', '2026-07-15 17:21:51.33103+05:30');
INSERT INTO public.user_sessions VALUES (5, 1, 'ae0d2be0-9ebf-4196-8c67-d62547ebfa7a', '2026-07-22 17:22:29.085231+05:30', NULL, '2026-07-15 17:22:28.768292+05:30', '2026-07-15 17:22:29.09406+05:30');
INSERT INTO public.user_sessions VALUES (10, 1, 'dc055ed3-1dd4-4395-bd87-a6ace02ab4f0', '2026-07-22 18:29:34.845508+05:30', NULL, '2026-07-15 18:29:34.578424+05:30', '2026-07-15 18:34:14.160336+05:30');
INSERT INTO public.user_sessions VALUES (12, 1, '322aeb8c-e45b-466a-bb80-3ee25895e256', '2026-07-23 11:15:17.716099+05:30', NULL, '2026-07-16 11:15:17.437848+05:30', '2026-07-16 11:15:17.962297+05:30');
INSERT INTO public.user_sessions VALUES (13, 1, 'dffdbfcf-a8bc-4276-80e2-aeb898e3df2a', '2026-07-23 11:19:07.791169+05:30', NULL, '2026-07-16 11:19:07.542262+05:30', '2026-07-16 11:19:07.797727+05:30');
INSERT INTO public.user_sessions VALUES (14, 1, 'a6549bf7-23c4-4a8a-ad90-9a54cf5e3f16', '2026-07-23 11:21:36.958685+05:30', NULL, '2026-07-16 11:21:36.729378+05:30', '2026-07-16 11:21:36.962246+05:30');
INSERT INTO public.user_sessions VALUES (15, 1, '25b1a70a-f5d9-4ce8-b62b-f20baddaa383', '2026-07-23 11:23:08.997237+05:30', NULL, '2026-07-16 11:23:08.760774+05:30', '2026-07-16 11:23:09.001232+05:30');
INSERT INTO public.user_sessions VALUES (11, 1, '9ba7263d-2def-48e3-9d0f-93aeee6d0887', '2026-07-23 11:02:39.000483+05:30', '2026-07-16 11:28:07.496168+05:30', '2026-07-16 11:02:38.750185+05:30', '2026-07-16 11:12:26.385779+05:30');
INSERT INTO public.user_sessions VALUES (61, 4, 'e5af3605-0f23-4167-b3b6-c9316bf06c74', '2026-07-29 16:27:29.993067+05:30', '2026-07-22 16:44:14.402168+05:30', '2026-07-22 16:27:29.73399+05:30', '2026-07-22 16:27:30.214203+05:30');
INSERT INTO public.user_sessions VALUES (48, 4, '9156db34-e514-43dc-ae5e-8891805bbb3c', '2026-07-28 12:56:32.202237+05:30', '2026-07-21 14:33:06.707855+05:30', '2026-07-21 12:56:32.203149+05:30', '2026-07-21 13:06:32.009544+05:30');
INSERT INTO public.user_sessions VALUES (33, 4, 'd52c992d-c746-4d3d-8fb1-407c6bb67f20', '2026-07-27 10:53:43.241334+05:30', '2026-07-20 11:15:19.809443+05:30', '2026-07-20 10:53:42.990215+05:30', '2026-07-20 10:53:57.893124+05:30');
INSERT INTO public.user_sessions VALUES (39, 4, 'c7234b9e-9e05-4cf2-8b38-6d4cfce84967', '2026-07-27 14:06:59.429953+05:30', '2026-07-20 14:40:00.042211+05:30', '2026-07-20 14:06:59.167052+05:30', '2026-07-20 14:40:00.044108+05:30');
INSERT INTO public.user_sessions VALUES (40, 4, 'a20a7fee-e324-4e64-a2fe-2964295bcfe2', '2026-07-27 14:40:00.042211+05:30', '2026-07-20 15:10:01.902385+05:30', '2026-07-20 14:40:00.043479+05:30', '2026-07-20 15:10:01.904121+05:30');
INSERT INTO public.user_sessions VALUES (43, 4, 'a03989b4-5bf6-411d-870b-31104f7de1ed', '2026-07-28 10:59:42.477161+05:30', NULL, '2026-07-21 10:59:42.214071+05:30', '2026-07-21 10:59:43.12008+05:30');
INSERT INTO public.user_sessions VALUES (41, 4, 'b094e2f8-f7cf-4787-94c8-7a067f4f3f0a', '2026-07-27 15:10:01.902385+05:30', '2026-07-20 15:21:57.005807+05:30', '2026-07-20 15:10:01.903587+05:30', '2026-07-20 15:10:01.912875+05:30');
INSERT INTO public.user_sessions VALUES (45, 4, 'f7b9984a-1450-4744-aaf0-2ea203e4218c', '2026-07-28 11:50:33.783194+05:30', '2026-07-21 12:20:34.263721+05:30', '2026-07-21 11:50:33.519124+05:30', '2026-07-21 12:20:34.265061+05:30');
INSERT INTO public.user_sessions VALUES (46, 4, 'ce0138dd-7417-4e96-ad51-84213a3e0263', '2026-07-28 12:20:34.263721+05:30', '2026-07-21 12:56:32.202237+05:30', '2026-07-21 12:20:34.264678+05:30', '2026-07-21 12:56:32.203625+05:30');
INSERT INTO public.user_sessions VALUES (24, 1, '7fc0e62c-cdcf-4753-a5a7-3291a5aed7e4', '2026-07-24 14:54:43.410239+05:30', NULL, '2026-07-17 14:54:43.154106+05:30', '2026-07-17 14:54:49.828558+05:30');
INSERT INTO public.user_sessions VALUES (57, 4, '4dd92496-1aa0-4423-922d-aa4e09c0753c', '2026-07-29 12:26:22.8138+05:30', '2026-07-22 12:56:46.255305+05:30', '2026-07-22 12:26:22.815518+05:30', '2026-07-22 12:45:02.462763+05:30');
INSERT INTO public.user_sessions VALUES (52, 4, '2e4a551e-c63d-4b02-a972-0ed2fa8c8881', '2026-07-28 17:06:53.467461+05:30', NULL, '2026-07-21 17:06:53.211136+05:30', '2026-07-21 17:09:07.256055+05:30');
INSERT INTO public.user_sessions VALUES (20, 1, '239bd2a7-6a45-481d-9fc7-a0b98d0603c5', '2026-07-23 18:40:56.073759+05:30', '2026-07-16 18:54:43.939503+05:30', '2026-07-16 18:40:55.806619+05:30', '2026-07-16 18:40:56.34914+05:30');
INSERT INTO public.user_sessions VALUES (56, 4, '5cb2d58a-7260-4975-9d19-e8eab4cc57eb', '2026-07-29 11:55:36.476395+05:30', '2026-07-22 12:26:22.8138+05:30', '2026-07-22 11:55:36.211172+05:30', '2026-07-22 12:26:22.817656+05:30');
INSERT INTO public.user_sessions VALUES (38, 1, '8f100667-5502-441e-bfdb-317ae30003cd', '2026-07-27 12:56:57.580367+05:30', NULL, '2026-07-20 12:56:57.325663+05:30', '2026-07-20 13:04:38.849431+05:30');
INSERT INTO public.user_sessions VALUES (42, 4, 'cfd121b6-d639-4059-b287-9539d732ece0', '2026-07-27 18:18:24.059567+05:30', '2026-07-20 19:02:48.45608+05:30', '2026-07-20 18:18:23.801465+05:30', '2026-07-20 18:30:01.440348+05:30');
INSERT INTO public.user_sessions VALUES (34, 4, '0689d538-45e6-4346-b1d0-233101dbbcd9', '2026-07-27 11:15:57.895098+05:30', '2026-07-20 12:14:01.361941+05:30', '2026-07-20 11:15:57.632056+05:30', '2026-07-20 11:16:41.126778+05:30');
INSERT INTO public.user_sessions VALUES (36, 4, '76db305d-5c09-44ef-957b-07253f5c6a89', '2026-07-27 12:26:02.094684+05:30', '2026-07-20 12:53:38.766354+05:30', '2026-07-20 12:26:01.840289+05:30', '2026-07-20 12:27:40.083009+05:30');
INSERT INTO public.user_sessions VALUES (27, 4, 'b5209b3e-98d7-4a0e-b705-a920229e5ad8', '2026-07-24 15:55:43.909133+05:30', '2026-07-21 09:58:30.780574+05:30', '2026-07-17 15:55:43.651965+05:30', '2026-07-17 15:55:50.826283+05:30');
INSERT INTO public.user_sessions VALUES (50, 4, '612616c2-7397-4615-8fdc-613047045808', '2026-07-28 14:33:10.274421+05:30', '2026-07-21 14:55:32.395644+05:30', '2026-07-21 14:33:10.017995+05:30', '2026-07-21 14:43:06.154362+05:30');
INSERT INTO public.user_sessions VALUES (49, 4, 'd1756396-7563-4864-bd04-92559a769e64', '2026-07-28 14:24:51.411001+05:30', '2026-07-21 15:54:40.23441+05:30', '2026-07-21 14:24:51.15134+05:30', '2026-07-21 14:32:24.805237+05:30');
INSERT INTO public.user_sessions VALUES (37, 4, 'f49e898c-2998-48eb-8a07-49857adfd858', '2026-07-27 12:54:10.616132+05:30', NULL, '2026-07-20 12:54:10.349425+05:30', '2026-07-20 12:56:32.334204+05:30');
INSERT INTO public.user_sessions VALUES (44, 4, '1a609ce0-0abb-431b-a2fd-0a86e8c6c0e5', '2026-07-28 11:07:40.969577+05:30', NULL, '2026-07-21 11:07:40.71999+05:30', '2026-07-21 11:07:41.325934+05:30');
INSERT INTO public.user_sessions VALUES (60, 1, '2a0fae2b-ca55-491c-a255-1c3a5753f361', '2026-07-29 14:29:22.620299+05:30', '2026-07-22 14:45:14.860831+05:30', '2026-07-22 14:29:22.366257+05:30', '2026-07-22 14:33:37.008805+05:30');
INSERT INTO public.user_sessions VALUES (59, 4, '03ac6bbe-4c9b-47de-bcd2-6f506945790a', '2026-07-29 12:56:54.886426+05:30', '2026-07-22 16:27:22.354342+05:30', '2026-07-22 12:56:54.628513+05:30', '2026-07-22 13:18:49.474347+05:30');
INSERT INTO public.user_sessions VALUES (51, 4, 'aa4cda3f-0f92-40e4-9b7d-51ec006f2e8b', '2026-07-28 16:23:16.215646+05:30', '2026-07-21 17:03:40.730744+05:30', '2026-07-21 16:23:15.946188+05:30', '2026-07-21 16:45:07.045235+05:30');
INSERT INTO public.user_sessions VALUES (55, 4, 'b3118b35-c428-4efa-bc27-e253c1bb683b', '2026-07-29 11:18:34.103816+05:30', '2026-07-22 11:49:51.181447+05:30', '2026-07-22 11:18:33.838555+05:30', '2026-07-22 11:27:55.359354+05:30');
INSERT INTO public.user_sessions VALUES (53, 4, '26e86677-54e3-4b0d-ba0e-4d09560752d8', '2026-07-28 17:09:14.867322+05:30', '2026-07-21 18:11:02.76898+05:30', '2026-07-21 17:09:14.612956+05:30', '2026-07-21 17:11:20.300239+05:30');
INSERT INTO public.user_sessions VALUES (63, 4, '9959ba92-377b-47f4-90e4-6c8d43538c24', '2026-07-29 17:03:20.533811+05:30', '2026-07-22 17:17:35.216461+05:30', '2026-07-22 17:03:20.273285+05:30', '2026-07-22 17:05:51.674505+05:30');
INSERT INTO public.user_sessions VALUES (54, 4, 'ee737f8a-689d-40da-be9e-14d5c2952b0c', '2026-07-28 18:11:07.465485+05:30', '2026-07-21 18:54:39.516349+05:30', '2026-07-21 18:11:07.203099+05:30', '2026-07-21 18:11:07.717417+05:30');
INSERT INTO public.user_sessions VALUES (66, 1, '05d62b6f-3703-4bb2-9286-0acf51056048', '2026-07-30 11:24:06.945072+05:30', '2026-07-23 11:53:12.474673+05:30', '2026-07-23 11:24:06.686524+05:30', '2026-07-23 11:41:15.148437+05:30');
INSERT INTO public.user_sessions VALUES (64, 4, '54dba42d-2e72-402b-97b3-b1ba3d35fcfe', '2026-07-30 10:30:43.971798+05:30', '2026-07-23 10:59:22.213454+05:30', '2026-07-23 10:30:43.723082+05:30', '2026-07-23 10:37:58.941711+05:30');
INSERT INTO public.user_sessions VALUES (62, 4, 'b62cf54a-ccf6-4eb0-a830-ef00003e5976', '2026-07-29 16:44:27.297137+05:30', '2026-07-22 17:03:10.225935+05:30', '2026-07-22 16:44:27.043436+05:30', '2026-07-22 16:45:29.165489+05:30');
INSERT INTO public.user_sessions VALUES (67, 1, '7f32680a-26e4-42cc-816f-8f864ac7c1ee', '2026-07-30 11:37:45.84713+05:30', NULL, '2026-07-23 11:37:45.615288+05:30', '2026-07-23 11:37:45.855157+05:30');
INSERT INTO public.user_sessions VALUES (68, 1, '93d52067-300c-4696-980e-c26258b1bebf', '2026-07-30 11:37:53.033259+05:30', NULL, '2026-07-23 11:37:52.801338+05:30', '2026-07-23 11:37:53.037164+05:30');
INSERT INTO public.user_sessions VALUES (70, 1, 'b5d2e61a-9f3f-419f-95a3-a4a77e269204', '2026-07-30 11:40:37.318342+05:30', NULL, '2026-07-23 11:40:37.083185+05:30', '2026-07-23 11:40:37.322671+05:30');
INSERT INTO public.user_sessions VALUES (69, 1, 'fce2ea45-286e-4010-b961-ffa9f7c40ed8', '2026-07-30 11:38:03.75785+05:30', NULL, '2026-07-23 11:38:03.522716+05:30', '2026-07-23 11:38:03.768032+05:30');
INSERT INTO public.user_sessions VALUES (71, 1, '6a7aa1e4-0a44-4902-a519-cc9cce1a79ac', '2026-07-30 11:43:09.536965+05:30', NULL, '2026-07-23 11:43:09.304603+05:30', '2026-07-23 11:43:09.542557+05:30');
INSERT INTO public.user_sessions VALUES (219, 1, '7af7e4fc-ef17-4146-b0de-b75e6202e755', '2026-08-10 17:39:05.553483+05:30', NULL, '2026-08-03 17:39:05.291825+05:30', '2026-08-03 17:53:33.044101+05:30');
INSERT INTO public.user_sessions VALUES (73, 1, 'c8b5dae5-4942-4277-802b-c2c0be76741b', '2026-07-30 11:49:44.855787+05:30', NULL, '2026-07-23 11:49:44.389332+05:30', '2026-07-23 11:49:44.862835+05:30');
INSERT INTO public.user_sessions VALUES (74, 1, '737e8259-5409-4087-bd82-bf2e41d19a0f', '2026-07-30 11:49:59.681941+05:30', NULL, '2026-07-23 11:49:59.445213+05:30', '2026-07-23 11:49:59.685963+05:30');
INSERT INTO public.user_sessions VALUES (65, 4, '3bab643b-bf5c-4183-bc53-d8b5accaa0b0', '2026-07-30 11:12:17.506974+05:30', '2026-07-23 11:51:54.693472+05:30', '2026-07-23 11:12:17.256247+05:30', '2026-07-23 11:12:17.680069+05:30');
INSERT INTO public.user_sessions VALUES (75, 1, 'cfa89065-1afc-4648-9647-000a97a4af70', '2026-07-30 11:50:04.989892+05:30', NULL, '2026-07-23 11:50:04.760048+05:30', '2026-07-23 11:50:04.996103+05:30');
INSERT INTO public.user_sessions VALUES (76, 1, '084363c0-0ab7-466d-b85f-14af7a361668', '2026-07-30 11:50:09.663563+05:30', NULL, '2026-07-23 11:50:09.428672+05:30', '2026-07-23 11:50:09.667411+05:30');
INSERT INTO public.user_sessions VALUES (77, 1, '8cffb278-3caa-4272-9a4d-52630e835981', '2026-07-30 11:50:23.099397+05:30', NULL, '2026-07-23 11:50:22.865761+05:30', '2026-07-23 11:50:23.104431+05:30');
INSERT INTO public.user_sessions VALUES (112, 4, 'cddd5370-15c1-42b6-9fa7-bd2e8b1fce01', '2026-08-03 15:36:02.370333+05:30', NULL, '2026-07-27 15:36:02.117398+05:30', '2026-07-27 15:45:27.79819+05:30');
INSERT INTO public.user_sessions VALUES (121, 4, '235c7f17-224e-4b4d-904e-724bb5f7e466', '2026-08-03 16:37:17.352487+05:30', NULL, '2026-07-27 16:37:17.099634+05:30', '2026-07-27 16:38:23.245093+05:30');
INSERT INTO public.user_sessions VALUES (118, 4, '78389747-8e62-4151-aca6-09757b82ba34', '2026-08-03 16:13:44.134742+05:30', NULL, '2026-07-27 16:13:43.872769+05:30', '2026-07-27 16:13:47.506319+05:30');
INSERT INTO public.user_sessions VALUES (102, 4, '5ca80359-b55f-43a5-b488-3603349dbd81', '2026-08-03 12:47:05.647811+05:30', NULL, '2026-07-27 12:47:05.391638+05:30', '2026-07-27 12:49:17.060994+05:30');
INSERT INTO public.user_sessions VALUES (104, 4, 'c223e24e-4e72-4e2c-a32f-4ddb1856dc50', '2026-08-03 12:50:00.698074+05:30', NULL, '2026-07-27 12:50:00.435135+05:30', '2026-07-27 12:50:01.022833+05:30');
INSERT INTO public.user_sessions VALUES (88, 4, '3122903e-d288-49cb-8f6b-9e2aa486745e', '2026-07-30 14:36:35.136465+05:30', '2026-07-23 16:16:18.390309+05:30', '2026-07-23 14:36:34.889089+05:30', '2026-07-23 15:00:43.802807+05:30');
INSERT INTO public.user_sessions VALUES (96, 4, 'da398aa6-12fa-439c-b1bb-b2a7590b955c', '2026-08-02 11:19:26.90897+05:30', '2026-07-26 11:58:16.44985+05:30', '2026-07-26 11:19:26.655581+05:30', '2026-07-26 11:19:30.406759+05:30');
INSERT INTO public.user_sessions VALUES (111, 4, '7c2d3fa9-9136-481b-887a-8d89b220cd8f', '2026-08-03 15:14:15.38776+05:30', '2026-07-27 15:35:53.462194+05:30', '2026-07-27 15:14:15.131177+05:30', '2026-07-27 15:19:02.532876+05:30');
INSERT INTO public.user_sessions VALUES (115, 4, '2224c263-0144-4e4c-8cb8-fa77f9e9770c', '2026-08-03 16:06:57.694777+05:30', NULL, '2026-07-27 16:06:57.440125+05:30', '2026-07-27 16:07:00.42493+05:30');
INSERT INTO public.user_sessions VALUES (78, 1, '98e5df67-7f5e-4ae1-83eb-6987667b9319', '2026-07-30 11:52:09.580093+05:30', '2026-07-23 12:59:20.729855+05:30', '2026-07-23 11:52:09.320414+05:30', '2026-07-23 12:21:46.043234+05:30');
INSERT INTO public.user_sessions VALUES (80, 1, '4bd8951d-2342-4c2d-aece-018c206ee2cc', '2026-07-30 12:02:36.520536+05:30', NULL, '2026-07-23 12:02:36.285683+05:30', '2026-07-23 12:02:36.52832+05:30');
INSERT INTO public.user_sessions VALUES (81, 1, '9223751e-266a-42d9-9faf-4d5b2694f364', '2026-07-30 12:02:48.652608+05:30', NULL, '2026-07-23 12:02:48.422683+05:30', '2026-07-23 12:02:48.656242+05:30');
INSERT INTO public.user_sessions VALUES (82, 1, '9cb42ff4-4682-4f54-99f5-4ec31220fb0c', '2026-07-30 12:02:56.993368+05:30', NULL, '2026-07-23 12:02:56.75795+05:30', '2026-07-23 12:02:56.997378+05:30');
INSERT INTO public.user_sessions VALUES (120, 4, 'b709af7d-3963-4077-afd1-941169b51491', '2026-08-03 16:36:44.707621+05:30', NULL, '2026-07-27 16:36:44.451411+05:30', '2026-07-27 16:37:04.109704+05:30');
INSERT INTO public.user_sessions VALUES (89, 4, 'ec9c0a82-369f-4b9f-9327-726b6fba5dc8', '2026-07-30 16:18:29.796446+05:30', '2026-07-23 17:14:41.490053+05:30', '2026-07-23 16:18:29.541866+05:30', '2026-07-23 16:18:31.570723+05:30');
INSERT INTO public.user_sessions VALUES (90, 1, 'bab53dc9-aafe-4c52-8064-45554e055442', '2026-07-30 17:04:31.609384+05:30', '2026-07-23 17:37:14.650411+05:30', '2026-07-23 17:04:31.359787+05:30', '2026-07-23 17:04:31.826011+05:30');
INSERT INTO public.user_sessions VALUES (93, 4, 'b98e91b7-d1cd-46ee-93f0-f381c3dcf9ba', '2026-07-31 14:43:41.094537+05:30', NULL, '2026-07-24 14:43:40.847692+05:30', '2026-07-24 14:44:39.072509+05:30');
INSERT INTO public.user_sessions VALUES (138, 4, '2118b15a-deaf-412f-a4cd-f95919e7df8b', '2026-08-03 18:03:57.587557+05:30', '2026-07-27 18:27:49.393837+05:30', '2026-07-27 18:03:57.328482+05:30', '2026-07-27 18:12:09.515354+05:30');
INSERT INTO public.user_sessions VALUES (124, 4, '747fa083-15cd-4988-9fd6-4078c8afaa83', '2026-08-03 17:19:18.026778+05:30', NULL, '2026-07-27 17:19:17.758231+05:30', '2026-07-27 17:19:30.27415+05:30');
INSERT INTO public.user_sessions VALUES (94, 4, '3ec0a25f-9c2f-4b16-930d-e88ffd8218be', '2026-07-31 14:44:49.820075+05:30', '2026-07-24 17:03:34.725424+05:30', '2026-07-24 14:44:49.561693+05:30', '2026-07-24 14:45:03.770098+05:30');
INSERT INTO public.user_sessions VALUES (95, 1, '32b1e219-1908-490b-ab78-b215a55e02f8', '2026-07-31 17:06:09.292649+05:30', NULL, '2026-07-24 17:06:09.029304+05:30', '2026-07-24 17:07:23.587646+05:30');
INSERT INTO public.user_sessions VALUES (103, 4, '09d5a0f8-2bf5-4e45-994b-726c89662774', '2026-08-03 12:47:29.023293+05:30', NULL, '2026-07-27 12:47:28.769845+05:30', '2026-07-27 12:49:37.664405+05:30');
INSERT INTO public.user_sessions VALUES (116, 4, '9a816f21-c9a7-4fce-a86b-2fb8612742ed', '2026-08-03 16:07:48.894174+05:30', '2026-07-27 16:26:27.911149+05:30', '2026-07-27 16:07:48.655083+05:30', '2026-07-27 16:12:37.970133+05:30');
INSERT INTO public.user_sessions VALUES (98, 4, 'c3cea4a4-db80-4d2b-a0d8-fbe42f949ac0', '2026-08-03 11:16:22.978236+05:30', '2026-07-27 11:47:29.305663+05:30', '2026-07-27 11:16:22.725238+05:30', '2026-07-27 11:21:09.869282+05:30');
INSERT INTO public.user_sessions VALUES (72, 1, '33fa3cd6-7531-43f1-9241-eff95df26c0e', '2026-07-30 11:45:26.508502+05:30', '2026-07-27 12:36:13.840836+05:30', '2026-07-23 11:45:26.260998+05:30', '2026-07-23 11:56:32.274319+05:30');
INSERT INTO public.user_sessions VALUES (119, 4, '5921b7b5-3963-455d-9ae8-1605362e3278', '2026-08-03 16:14:47.194469+05:30', '2026-07-27 16:35:33.446087+05:30', '2026-07-27 16:14:46.939621+05:30', '2026-07-27 16:16:03.07091+05:30');
INSERT INTO public.user_sessions VALUES (105, 1, '0614efea-70d6-4554-8ea6-c68a93701195', '2026-08-03 12:50:31.14657+05:30', '2026-07-27 15:08:58.640326+05:30', '2026-07-27 12:50:30.882956+05:30', '2026-07-27 12:51:06.559821+05:30');
INSERT INTO public.user_sessions VALUES (99, 1, '15125ff6-4599-414c-bbd4-2ae545bbb1d8', '2026-08-03 12:41:31.818302+05:30', NULL, '2026-07-27 12:41:31.563565+05:30', '2026-07-27 12:46:21.748223+05:30');
INSERT INTO public.user_sessions VALUES (106, 4, '467518d2-80d1-41ed-a19f-0b2371a391ce', '2026-08-03 12:50:57.278181+05:30', '2026-07-27 13:08:47.775224+05:30', '2026-07-27 12:50:57.022902+05:30', '2026-07-27 12:54:25.28688+05:30');
INSERT INTO public.user_sessions VALUES (100, 4, 'ddbed34c-d1de-4fa9-ab93-c8952b41f714', '2026-08-03 12:42:22.405791+05:30', NULL, '2026-07-27 12:42:22.14581+05:30', '2026-07-27 12:42:26.344958+05:30');
INSERT INTO public.user_sessions VALUES (91, 1, 'c4eb5126-06d5-41a4-aecb-bc9634fa28ea', '2026-07-30 17:37:23.649651+05:30', NULL, '2026-07-23 17:37:23.423593+05:30', '2026-07-23 17:37:23.86695+05:30');
INSERT INTO public.user_sessions VALUES (92, 1, '3f5c60fd-a3bb-4612-860e-fc4538ad52c6', '2026-07-31 10:33:08.776388+05:30', NULL, '2026-07-24 10:33:08.533679+05:30', '2026-07-24 10:33:08.793576+05:30');
INSERT INTO public.user_sessions VALUES (86, 4, '0000dc53-a399-416b-b87c-a842daa3d6e5', '2026-07-30 13:00:14.204083+05:30', '2026-07-23 13:34:26.675348+05:30', '2026-07-23 13:00:13.945779+05:30', '2026-07-23 13:07:47.833466+05:30');
INSERT INTO public.user_sessions VALUES (79, 1, '6141fb08-9a10-42d3-927a-52078a845c9c', '2026-07-30 11:53:19.226925+05:30', '2026-07-23 14:30:16.75896+05:30', '2026-07-23 11:53:18.962836+05:30', '2026-07-23 12:16:44.030527+05:30');
INSERT INTO public.user_sessions VALUES (83, 1, '98b3edd6-fbad-44b4-967d-5129f59d0fac', '2026-07-30 12:08:32.181214+05:30', NULL, '2026-07-23 12:08:31.948903+05:30', '2026-07-23 12:08:32.18763+05:30');
INSERT INTO public.user_sessions VALUES (84, 1, 'be733798-3f0f-49ff-ab3d-8b7a910c1121', '2026-07-30 12:08:40.494846+05:30', NULL, '2026-07-23 12:08:40.264733+05:30', '2026-07-23 12:08:40.498696+05:30');
INSERT INTO public.user_sessions VALUES (85, 1, '3bb60020-dd9f-4ef9-bcbf-d2fae2916951', '2026-07-30 12:08:47.358476+05:30', NULL, '2026-07-23 12:08:47.11863+05:30', '2026-07-23 12:08:47.362618+05:30');
INSERT INTO public.user_sessions VALUES (87, 4, 'fc96aa45-dc1f-4444-a59c-e4f133cc04a6', '2026-07-30 14:08:35.36319+05:30', '2026-07-23 14:36:25.89855+05:30', '2026-07-23 14:08:35.112879+05:30', '2026-07-23 14:18:10.948681+05:30');
INSERT INTO public.user_sessions VALUES (130, 4, '1de29e5f-6e3d-4fe5-8f24-b429b9983542', '2026-08-03 17:42:17.151595+05:30', NULL, '2026-07-27 17:42:16.886499+05:30', '2026-07-27 17:43:08.663688+05:30');
INSERT INTO public.user_sessions VALUES (109, 4, '14830290-6940-4c1c-a7da-627a63354f80', '2026-08-03 14:49:35.104292+05:30', '2026-07-27 16:13:12.748538+05:30', '2026-07-27 14:49:34.851352+05:30', '2026-07-27 14:59:44.389103+05:30');
INSERT INTO public.user_sessions VALUES (97, 4, '1f03cb49-8398-49cb-a498-31d8215af455', '2026-08-03 10:25:21.987444+05:30', '2026-07-27 12:42:14.5041+05:30', '2026-07-27 10:25:21.726856+05:30', '2026-07-27 10:25:54.976804+05:30');
INSERT INTO public.user_sessions VALUES (113, 4, 'e34d2900-5bd7-4ab8-a17e-7d4dea4e3b52', '2026-08-03 15:44:37.584641+05:30', '2026-07-27 15:58:41.465165+05:30', '2026-07-27 15:44:37.324535+05:30', '2026-07-27 15:47:14.888033+05:30');
INSERT INTO public.user_sessions VALUES (107, 4, '709fc67b-15ce-4adb-9087-db0a188aa477', '2026-08-03 14:41:24.109831+05:30', NULL, '2026-07-27 14:41:23.836907+05:30', '2026-07-27 14:43:13.46232+05:30');
INSERT INTO public.user_sessions VALUES (117, 4, '80af00cd-03de-4b07-93fd-665f10a3d594', '2026-08-03 16:13:16.616404+05:30', NULL, '2026-07-27 16:13:16.360725+05:30', '2026-07-27 16:13:31.676026+05:30');
INSERT INTO public.user_sessions VALUES (101, 4, '16de8971-1667-485f-a6bf-9f0c9a63c2bf', '2026-08-03 12:43:09.722748+05:30', NULL, '2026-07-27 12:43:09.452811+05:30', '2026-07-27 12:45:00.394616+05:30');
INSERT INTO public.user_sessions VALUES (108, 4, 'cc161f0b-e861-4fb4-820c-91e063d2dc66', '2026-08-03 14:47:29.937452+05:30', NULL, '2026-07-27 14:47:29.686483+05:30', '2026-07-27 14:48:49.971914+05:30');
INSERT INTO public.user_sessions VALUES (133, 4, 'e1a68817-d7c2-4be1-a7c1-7318fa012686', '2026-08-03 17:44:27.082342+05:30', '2026-07-27 17:55:33.787895+05:30', '2026-07-27 17:44:26.819256+05:30', '2026-07-27 17:44:40.028078+05:30');
INSERT INTO public.user_sessions VALUES (114, 4, 'aed3c61c-4c3f-4cff-9a3e-3780b0f24c5a', '2026-08-03 15:45:54.046275+05:30', NULL, '2026-07-27 15:45:53.79914+05:30', '2026-07-27 16:05:26.505874+05:30');
INSERT INTO public.user_sessions VALUES (110, 4, 'f26d93b8-7f08-4dcf-8f6c-e2a800da1691', '2026-08-03 15:09:09.618418+05:30', NULL, '2026-07-27 15:09:09.356117+05:30', '2026-07-27 15:13:46.70297+05:30');
INSERT INTO public.user_sessions VALUES (134, 4, 'd8c871d5-b3a3-4cf0-b72c-5f8f81a92bb1', '2026-08-03 17:55:41.07571+05:30', NULL, '2026-07-27 17:55:40.817455+05:30', '2026-07-27 17:56:51.988473+05:30');
INSERT INTO public.user_sessions VALUES (126, 4, '93910789-9ca8-4421-930c-17e25309f74f', '2026-08-03 17:21:02.21257+05:30', NULL, '2026-07-27 17:21:01.693714+05:30', '2026-07-27 17:38:43.694762+05:30');
INSERT INTO public.user_sessions VALUES (125, 4, '78b0fb40-ebc6-4dc0-a1b2-68470b855c95', '2026-08-03 17:19:53.131716+05:30', NULL, '2026-07-27 17:19:52.889572+05:30', '2026-07-27 17:20:51.233634+05:30');
INSERT INTO public.user_sessions VALUES (127, 4, '1b864c4b-7053-4507-9867-22ae00e6e135', '2026-08-03 17:22:00.754184+05:30', NULL, '2026-07-27 17:22:00.49776+05:30', '2026-07-27 17:25:35.294762+05:30');
INSERT INTO public.user_sessions VALUES (132, 4, 'b54df8a5-c1da-48d6-9705-fae82394a1f8', '2026-08-03 17:43:58.836083+05:30', NULL, '2026-07-27 17:43:58.572155+05:30', '2026-07-27 18:03:49.982624+05:30');
INSERT INTO public.user_sessions VALUES (122, 4, '5dc044bd-5078-4b53-bade-90dc36d0a58e', '2026-08-03 16:38:35.235008+05:30', NULL, '2026-07-27 16:38:34.981697+05:30', '2026-07-27 16:38:44.478651+05:30');
INSERT INTO public.user_sessions VALUES (123, 4, 'c3088930-ca17-4c4b-9294-0f7f82c2c04c', '2026-08-03 16:38:56.602939+05:30', '2026-07-27 16:50:15.542583+05:30', '2026-07-27 16:38:56.347297+05:30', '2026-07-27 16:39:41.301092+05:30');
INSERT INTO public.user_sessions VALUES (136, 4, 'e0c6a133-daca-4775-a9fe-e77db8b63ea2', '2026-08-03 17:57:04.388612+05:30', NULL, '2026-07-27 17:57:04.389127+05:30', '2026-07-27 17:58:06.968274+05:30');
INSERT INTO public.user_sessions VALUES (129, 4, '30a77b25-c7b6-41e4-a5a4-fc0e50cc1829', '2026-08-03 17:40:18.629069+05:30', NULL, '2026-07-27 17:40:18.362193+05:30', '2026-07-27 17:41:40.244978+05:30');
INSERT INTO public.user_sessions VALUES (128, 4, '5105b11c-7508-4272-8d57-6e0158622dc8', '2026-08-03 17:27:57.153222+05:30', NULL, '2026-07-27 17:27:56.896483+05:30', '2026-07-27 17:42:03.434959+05:30');
INSERT INTO public.user_sessions VALUES (131, 4, '36ab3566-9bf5-438c-966f-4529f4b17762', '2026-08-03 17:42:41.17566+05:30', NULL, '2026-07-27 17:42:40.922011+05:30', '2026-07-27 17:43:27.023369+05:30');
INSERT INTO public.user_sessions VALUES (135, 4, 'cb392509-56fa-4368-b8f3-91a1a2ef6f92', '2026-08-03 17:56:59.169822+05:30', '2026-07-27 17:57:04.388612+05:30', '2026-07-27 17:56:58.910311+05:30', '2026-07-27 17:57:04.389498+05:30');
INSERT INTO public.user_sessions VALUES (144, 4, 'e2f14a03-c1df-47fe-b954-2dfe83d22659', '2026-08-04 07:39:30.568795+05:30', NULL, '2026-07-28 07:39:30.312123+05:30', '2026-07-28 07:57:32.934207+05:30');
INSERT INTO public.user_sessions VALUES (137, 4, '235df356-ed37-485e-b8b3-586518612087', '2026-08-03 17:58:29.264535+05:30', NULL, '2026-07-27 17:58:28.99448+05:30', '2026-07-27 18:04:21.856793+05:30');
INSERT INTO public.user_sessions VALUES (140, 4, '693bd975-4635-4e9b-b993-7b4e555d0dad', '2026-08-03 18:36:21.329932+05:30', '2026-07-27 18:55:45.302779+05:30', '2026-07-27 18:36:21.33484+05:30', '2026-07-27 18:45:33.832959+05:30');
INSERT INTO public.user_sessions VALUES (142, 4, 'f96e60c3-99ae-4510-99c5-9c66499a162f', '2026-08-03 18:55:54.199122+05:30', '2026-07-28 07:26:10.796921+05:30', '2026-07-27 18:55:53.935825+05:30', '2026-07-27 18:59:58.590252+05:30');
INSERT INTO public.user_sessions VALUES (146, 4, '4a8d4d3d-e617-4fc7-910d-3defeb26cc8c', '2026-08-04 07:57:43.431717+05:30', '2026-07-28 08:21:08.461782+05:30', '2026-07-28 07:57:43.16131+05:30', '2026-07-28 08:05:08.822463+05:30');
INSERT INTO public.user_sessions VALUES (148, 4, '9f7df7c6-0421-43f6-a75e-8fabd1cfb39e', '2026-08-04 10:57:56.036711+05:30', NULL, '2026-07-28 10:57:55.785289+05:30', '2026-07-28 10:58:46.036042+05:30');
INSERT INTO public.user_sessions VALUES (171, 4, 'b98e4155-91f8-40a9-acc6-fa0f42ae29e6', '2026-08-07 02:19:46.826443+05:30', NULL, '2026-07-31 02:19:46.559168+05:30', '2026-07-31 02:21:25.415477+05:30');
INSERT INTO public.user_sessions VALUES (183, 1, 'ab9d0273-61f7-4687-8c62-490d35ddb032', '2026-08-07 04:54:54.856933+05:30', '2026-07-31 05:23:26.528708+05:30', '2026-07-31 04:54:54.600188+05:30', '2026-07-31 04:54:55.048554+05:30');
INSERT INTO public.user_sessions VALUES (176, 4, 'e10eacc1-0213-4990-abf2-5cb42afdb927', '2026-08-07 03:26:04.8203+05:30', NULL, '2026-07-31 03:26:04.558096+05:30', '2026-07-31 03:26:08.388288+05:30');
INSERT INTO public.user_sessions VALUES (179, 1, 'e968ccc3-64cb-4fc2-a7db-31dfce4b713a', '2026-08-07 03:37:55.947845+05:30', '2026-07-31 03:50:11.944466+05:30', '2026-07-31 03:37:55.691815+05:30', '2026-07-31 03:38:03.754253+05:30');
INSERT INTO public.user_sessions VALUES (193, 4, '70366359-48ed-49c4-b333-028d09eeb9da', '2026-08-07 15:13:28.846409+05:30', '2026-07-31 16:19:24.538618+05:30', '2026-07-31 15:13:28.586477+05:30', '2026-07-31 15:18:24.762464+05:30');
INSERT INTO public.user_sessions VALUES (175, 4, '0a5988d8-b0a2-400a-ab87-75e1d574a91f', '2026-08-07 03:10:32.134817+05:30', '2026-07-31 03:21:55.273738+05:30', '2026-07-31 03:10:31.885433+05:30', '2026-07-31 03:11:06.986522+05:30');
INSERT INTO public.user_sessions VALUES (170, 4, 'a6cd8732-9535-4b71-bb71-e1ce93f296e1', '2026-08-06 18:16:47.419799+05:30', '2026-07-30 19:07:23.490027+05:30', '2026-07-30 18:16:47.163118+05:30', '2026-07-30 18:36:34.82702+05:30');
INSERT INTO public.user_sessions VALUES (159, 1, 'b75316b8-7622-4466-8362-fef524d504c0', '2026-08-05 15:56:30.849593+05:30', '2026-07-29 16:15:28.602332+05:30', '2026-07-29 15:56:30.597408+05:30', '2026-07-29 16:01:10.389415+05:30');
INSERT INTO public.user_sessions VALUES (169, 4, 'c75af1cd-042b-4859-baa0-564e661f32c3', '2026-08-06 18:11:14.796357+05:30', NULL, '2026-07-30 18:11:14.54602+05:30', '2026-07-30 18:12:06.145238+05:30');
INSERT INTO public.user_sessions VALUES (157, 4, '7230cc36-d712-43c2-a3b2-c50f9e85c546', '2026-08-05 10:52:41.464828+05:30', NULL, '2026-07-29 10:52:41.183591+05:30', '2026-07-29 10:52:42.186273+05:30');
INSERT INTO public.user_sessions VALUES (147, 4, '170718cb-ac97-4b48-835a-3e7f846c882d', '2026-08-04 08:24:16.791141+05:30', '2026-07-28 09:02:58.767992+05:30', '2026-07-28 08:24:16.523147+05:30', '2026-07-28 08:29:50.487853+05:30');
INSERT INTO public.user_sessions VALUES (164, 1, '33ae133b-2cd9-4a66-974f-0ecc880205e3', '2026-08-06 14:55:34.805399+05:30', '2026-07-30 16:18:24.059823+05:30', '2026-07-30 14:55:34.562011+05:30', '2026-07-30 14:56:08.179712+05:30');
INSERT INTO public.user_sessions VALUES (165, 1, 'bcc1e340-cc67-424d-8ad3-0f27ab0f9849', '2026-08-06 16:23:34.231612+05:30', '2026-07-30 19:07:39.339901+05:30', '2026-07-30 16:23:33.983269+05:30', '2026-07-30 16:23:34.487732+05:30');
INSERT INTO public.user_sessions VALUES (150, 4, '2cc197a7-b417-4199-bdfe-72dca01a55cc', '2026-08-04 11:29:56.561139+05:30', NULL, '2026-07-28 11:29:56.563828+05:30', '2026-07-28 11:46:13.599739+05:30');
INSERT INTO public.user_sessions VALUES (160, 1, 'a27b4f81-4712-4364-90e8-0d4fc66219a5', '2026-08-05 16:24:42.475719+05:30', '2026-07-29 19:17:10.392527+05:30', '2026-07-29 16:24:42.215953+05:30', '2026-07-29 16:28:05.45481+05:30');
INSERT INTO public.user_sessions VALUES (141, 4, '10298ee1-260b-4d5d-932a-4e0dafb2b3a4', '2026-08-03 18:40:14.904282+05:30', '2026-07-27 19:27:54.395478+05:30', '2026-07-27 18:40:14.655885+05:30', '2026-07-27 19:04:35.639755+05:30');
INSERT INTO public.user_sessions VALUES (195, 4, '0feb3b57-5c0a-47e0-ab5d-32982ed2247a', '2026-08-07 16:19:32.745268+05:30', '2026-07-31 17:11:31.443333+05:30', '2026-07-31 16:19:32.489257+05:30', '2026-07-31 16:19:37.77058+05:30');
INSERT INTO public.user_sessions VALUES (145, 4, 'e373b911-e59e-4b3a-92e0-be8bd03596ae', '2026-08-04 07:50:57.682863+05:30', NULL, '2026-07-28 07:50:57.42876+05:30', '2026-07-28 07:57:22.885758+05:30');
INSERT INTO public.user_sessions VALUES (158, 4, '6bad6f4b-075d-4010-b807-510c0151b6c2', '2026-08-05 15:43:05.931298+05:30', NULL, '2026-07-29 15:43:05.663513+05:30', '2026-07-29 15:50:14.572493+05:30');
INSERT INTO public.user_sessions VALUES (153, 4, 'eecd3a63-3333-4e8e-9fec-9f8b13e72446', '2026-08-04 12:16:55.411822+05:30', '2026-07-28 12:39:07.213696+05:30', '2026-07-28 12:16:55.155034+05:30', '2026-07-28 12:27:15.265134+05:30');
INSERT INTO public.user_sessions VALUES (143, 4, 'db75eca3-05a6-486a-ba9f-fe9c6c98906e', '2026-08-04 07:29:03.477866+05:30', NULL, '2026-07-28 07:29:03.208755+05:30', '2026-07-28 07:39:19.038809+05:30');
INSERT INTO public.user_sessions VALUES (204, 4, 'dc7ada52-949e-4de4-ad87-c3ce8b5de69d', '2026-08-10 12:11:40.776372+05:30', '2026-08-03 12:37:21.776431+05:30', '2026-08-03 12:11:40.519136+05:30', '2026-08-03 12:11:41.035607+05:30');
INSERT INTO public.user_sessions VALUES (139, 4, '14f55436-7818-453d-b225-1ba1d1d39192', '2026-08-03 18:04:32.122949+05:30', '2026-07-27 18:36:21.329932+05:30', '2026-07-27 18:04:31.860438+05:30', '2026-07-27 18:36:21.337114+05:30');
INSERT INTO public.user_sessions VALUES (184, 4, 'b3d55530-5b2a-4b6c-aae1-606215c3622f', '2026-08-07 04:57:54.931377+05:30', '2026-07-31 05:23:32.037431+05:30', '2026-07-31 04:57:54.932805+05:30', '2026-07-31 05:07:40.662108+05:30');
INSERT INTO public.user_sessions VALUES (161, 1, 'd7fc8c60-c8e6-4e32-a9a0-ec2c901190f6', '2026-08-06 10:26:12.438311+05:30', '2026-07-30 11:38:33.977696+05:30', '2026-07-30 10:26:12.174086+05:30', '2026-07-30 10:26:12.797313+05:30');
INSERT INTO public.user_sessions VALUES (162, 1, 'd6a7f165-a468-4b5c-ad2d-d428de9946b3', '2026-08-06 11:36:57.151248+05:30', '2026-07-30 12:56:17.129755+05:30', '2026-07-30 11:36:56.89425+05:30', '2026-07-30 11:38:34.097232+05:30');
INSERT INTO public.user_sessions VALUES (173, 4, 'f381572f-0765-48d6-983d-71b941dd208c', '2026-08-07 02:51:35.533532+05:30', NULL, '2026-07-31 02:51:35.268661+05:30', '2026-07-31 02:56:34.66953+05:30');
INSERT INTO public.user_sessions VALUES (163, 1, '529c72b6-e600-4ed0-96c2-6dee24ba64e5', '2026-08-06 12:13:28.111717+05:30', '2026-07-30 13:03:30.576994+05:30', '2026-07-30 12:13:27.856128+05:30', '2026-07-30 12:14:13.829179+05:30');
INSERT INTO public.user_sessions VALUES (149, 4, 'e4b9ee79-041e-4afa-b6d7-879ad91499eb', '2026-08-04 10:59:27.771021+05:30', '2026-07-28 11:29:56.561139+05:30', '2026-07-28 10:59:27.522809+05:30', '2026-07-28 11:29:56.565463+05:30');
INSERT INTO public.user_sessions VALUES (166, 1, 'b1c471c5-a5d7-452a-a731-5470fa561680', '2026-08-06 16:25:26.503097+05:30', '2026-07-30 16:52:56.878672+05:30', '2026-07-30 16:25:26.242745+05:30', '2026-07-30 16:25:26.755007+05:30');
INSERT INTO public.user_sessions VALUES (181, 1, 'a8a7d25d-d7e4-47f3-ab67-321445b01a99', '2026-08-07 04:14:50.721142+05:30', '2026-07-31 04:46:00.977495+05:30', '2026-07-31 04:14:50.458612+05:30', '2026-07-31 04:35:55.672344+05:30');
INSERT INTO public.user_sessions VALUES (155, 4, '9b76f1a4-f3ae-42c0-8919-a26d9ce0be27', '2026-08-04 12:56:22.421948+05:30', '2026-07-28 13:30:58.123838+05:30', '2026-07-28 12:56:22.427853+05:30', '2026-07-28 13:00:37.162154+05:30');
INSERT INTO public.user_sessions VALUES (185, 1, '23381364-ad07-4c4e-b909-f54b3328d2ed', '2026-08-07 10:07:38.7169+05:30', NULL, '2026-07-31 10:07:38.454127+05:30', '2026-07-31 10:07:41.892865+05:30');
INSERT INTO public.user_sessions VALUES (156, 4, '3f75d384-54b9-404b-8d46-7e4f58de64ce', '2026-08-04 13:10:42.077399+05:30', '2026-07-28 16:01:09.842281+05:30', '2026-07-28 13:10:41.817062+05:30', '2026-07-28 13:12:37.497267+05:30');
INSERT INTO public.user_sessions VALUES (182, 4, '643dce92-a80b-4c70-bb3b-426e80fa2863', '2026-08-07 04:25:56.31636+05:30', '2026-07-31 04:57:54.931377+05:30', '2026-07-31 04:25:56.06142+05:30', '2026-07-31 04:57:54.934315+05:30');
INSERT INTO public.user_sessions VALUES (151, 4, '124cb259-bfdf-4c8d-8001-3b369865c9a0', '2026-08-04 11:46:20.586682+05:30', NULL, '2026-07-28 11:46:20.327222+05:30', '2026-07-28 11:53:09.043557+05:30');
INSERT INTO public.user_sessions VALUES (152, 4, '6c1f5d8c-477d-4d27-ba5d-be153588b7b1', '2026-08-04 11:53:33.059302+05:30', NULL, '2026-07-28 11:53:32.800687+05:30', '2026-07-28 12:14:45.865021+05:30');
INSERT INTO public.user_sessions VALUES (154, 4, '47251aaa-993e-4d38-8eba-22d85b4dadd2', '2026-08-04 12:24:09.330735+05:30', '2026-07-28 12:56:22.421948+05:30', '2026-07-28 12:24:09.085793+05:30', '2026-07-28 12:56:22.429869+05:30');
INSERT INTO public.user_sessions VALUES (174, 4, '9994fce0-dd7c-41f8-9518-5a8404cdb747', '2026-08-07 02:56:57.520452+05:30', '2026-07-31 03:08:40.22619+05:30', '2026-07-31 02:56:57.26255+05:30', '2026-07-31 02:58:25.959268+05:30');
INSERT INTO public.user_sessions VALUES (172, 4, 'dcb0fa5a-44b0-4a3b-8ae8-df52636685fd', '2026-08-07 02:37:46.778126+05:30', NULL, '2026-07-31 02:37:46.525929+05:30', '2026-07-31 02:38:12.218412+05:30');
INSERT INTO public.user_sessions VALUES (168, 4, '71e46eb9-d0e5-473f-87d4-99bd410265b6', '2026-08-06 18:05:21.492461+05:30', '2026-07-31 02:51:17.602104+05:30', '2026-07-30 18:05:21.23073+05:30', '2026-07-30 18:08:16.783916+05:30');
INSERT INTO public.user_sessions VALUES (205, 4, 'd4c1fe20-0112-4729-8b86-bf07c43b570d', '2026-08-10 14:12:23.090841+05:30', '2026-08-03 14:47:12.89609+05:30', '2026-08-03 14:12:22.811303+05:30', '2026-08-03 14:47:12.898241+05:30');
INSERT INTO public.user_sessions VALUES (203, 1, '03615cf9-ca56-4701-b9fc-c3922b1e3da1', '2026-08-10 12:10:30.655213+05:30', NULL, '2026-08-03 12:10:30.403089+05:30', '2026-08-03 12:10:52.66757+05:30');
INSERT INTO public.user_sessions VALUES (198, 1, '29acdfc7-defe-435a-9ec2-5761f5e691eb', '2026-08-07 17:24:28.924243+05:30', NULL, '2026-07-31 17:24:28.928647+05:30', '2026-07-31 17:27:08.946263+05:30');
INSERT INTO public.user_sessions VALUES (206, 4, 'a6a1132e-2b6c-4d0e-be35-8f78f8ce8fe7', '2026-08-10 14:16:29.95789+05:30', NULL, '2026-08-03 14:16:29.705303+05:30', '2026-08-03 14:16:30.050585+05:30');
INSERT INTO public.user_sessions VALUES (197, 1, '1a05b9cb-c741-49ad-91be-18effd1e386a', '2026-08-07 16:53:07.377322+05:30', '2026-07-31 17:24:28.924243+05:30', '2026-07-31 16:53:07.125593+05:30', '2026-07-31 17:24:28.930001+05:30');
INSERT INTO public.user_sessions VALUES (186, 4, '1e718654-a298-413b-aa3f-034a7a4e6c97', '2026-08-07 10:08:37.314156+05:30', NULL, '2026-07-31 10:08:37.059241+05:30', '2026-07-31 10:16:51.285622+05:30');
INSERT INTO public.user_sessions VALUES (167, 1, '6a1f5637-7d8f-4e8c-8478-730bb4b456b6', '2026-08-06 16:56:06.19209+05:30', NULL, '2026-07-30 16:56:05.931081+05:30', '2026-07-30 17:00:57.581973+05:30');
INSERT INTO public.user_sessions VALUES (189, 1, '93279e64-ae60-4619-b2a1-011fb3a47385', '2026-08-07 12:29:24.929153+05:30', '2026-07-31 13:23:26.132057+05:30', '2026-07-31 12:29:24.681813+05:30', '2026-07-31 12:51:01.580352+05:30');
INSERT INTO public.user_sessions VALUES (192, 4, '5f71495e-3c0e-4e78-abae-4b3f42aff291', '2026-08-07 14:53:10.808704+05:30', '2026-07-31 15:12:12.521786+05:30', '2026-07-31 14:53:10.547641+05:30', '2026-07-31 14:58:56.808317+05:30');
INSERT INTO public.user_sessions VALUES (190, 1, 'dbcacada-f093-4138-b5bb-058c411f8c65', '2026-08-07 13:26:50.264867+05:30', NULL, '2026-07-31 13:26:50.008703+05:30', '2026-07-31 13:49:06.258348+05:30');
INSERT INTO public.user_sessions VALUES (180, 1, '1ef443da-5655-41ab-881b-7dbb049d08a0', '2026-08-07 03:50:22.605999+05:30', '2026-07-31 04:14:42.949225+05:30', '2026-07-31 03:50:22.343754+05:30', '2026-07-31 04:03:20.284508+05:30');
INSERT INTO public.user_sessions VALUES (202, 4, '991e141c-54e0-42a3-8f22-e5a04001a611', '2026-08-10 12:09:44.657543+05:30', NULL, '2026-08-03 12:09:44.393411+05:30', '2026-08-03 12:09:55.652018+05:30');
INSERT INTO public.user_sessions VALUES (178, 4, 'ed6fa0ce-c25b-4ee5-814f-3cfaeaa16f25', '2026-08-07 03:35:17.78876+05:30', '2026-07-31 04:25:27.546019+05:30', '2026-07-31 03:35:17.532822+05:30', '2026-07-31 03:57:42.460271+05:30');
INSERT INTO public.user_sessions VALUES (177, 1, '72ed5574-9785-4839-9888-fdcecfe92594', '2026-08-07 03:34:33.124985+05:30', NULL, '2026-07-31 03:34:32.866134+05:30', '2026-07-31 03:37:20.552032+05:30');
INSERT INTO public.user_sessions VALUES (187, 4, '5dddfcd5-4654-4e73-a101-ad37e256586c', '2026-08-07 10:17:02.268446+05:30', '2026-07-31 10:47:33.49698+05:30', '2026-07-31 10:17:02.004415+05:30', '2026-07-31 10:36:45.599053+05:30');
INSERT INTO public.user_sessions VALUES (188, 4, '860c0a80-41e6-48f6-984c-45df09afcafe', '2026-08-07 12:11:51.966542+05:30', NULL, '2026-07-31 12:11:51.702819+05:30', '2026-07-31 12:17:32.539891+05:30');
INSERT INTO public.user_sessions VALUES (201, 4, 'cdd518a4-e761-4d23-ae58-4f7a4276d169', '2026-08-10 11:21:52.733989+05:30', NULL, '2026-08-03 11:21:52.46591+05:30', '2026-08-03 11:29:58.146485+05:30');
INSERT INTO public.user_sessions VALUES (191, 4, 'e9775849-ad16-42d7-bd18-57a2673ed3ef', '2026-08-07 13:49:54.222639+05:30', '2026-07-31 14:52:31.585954+05:30', '2026-07-31 13:49:53.981389+05:30', '2026-07-31 13:58:13.646809+05:30');
INSERT INTO public.user_sessions VALUES (196, 1, '24cf94c6-3a9c-40d8-ab2a-2a11752360af', '2026-08-07 16:23:01.067675+05:30', '2026-07-31 16:52:58.996536+05:30', '2026-07-31 16:23:00.811401+05:30', '2026-07-31 16:36:01.521162+05:30');
INSERT INTO public.user_sessions VALUES (194, 1, '17dd5219-d8dd-4f21-982f-958e4739a820', '2026-08-07 15:29:33.075741+05:30', '2026-07-31 15:49:17.660181+05:30', '2026-07-31 15:29:32.818249+05:30', '2026-07-31 15:37:52.367892+05:30');
INSERT INTO public.user_sessions VALUES (212, 4, 'f03d6c8d-1aad-47d4-940c-dbb3f8215741', '2026-08-10 15:14:50.168682+05:30', '2026-08-03 15:44:19.303959+05:30', '2026-08-03 15:14:49.917673+05:30', '2026-08-03 15:14:50.376966+05:30');
INSERT INTO public.user_sessions VALUES (207, 1, '03eefe8f-45e9-4df2-b062-5f7340fbfdc6', '2026-08-10 14:16:55.120943+05:30', NULL, '2026-08-03 14:16:54.857879+05:30', '2026-08-03 14:17:03.227816+05:30');
INSERT INTO public.user_sessions VALUES (210, 4, 'f580863f-4135-4583-aad9-cd1491ad3943', '2026-08-10 15:10:38.270046+05:30', NULL, '2026-08-03 15:10:38.015362+05:30', '2026-08-03 15:10:38.371684+05:30');
INSERT INTO public.user_sessions VALUES (200, 4, '2d7d01d6-9d12-4a5d-ba9f-664493225472', '2026-08-07 18:22:01.359864+05:30', '2026-07-31 19:02:10.638942+05:30', '2026-07-31 18:22:01.094572+05:30', '2026-07-31 18:22:01.63061+05:30');
INSERT INTO public.user_sessions VALUES (208, 4, '3ac27835-9280-494e-9949-0f909c0a7836', '2026-08-10 14:37:50.96761+05:30', NULL, '2026-08-03 14:37:50.702808+05:30', '2026-08-03 14:55:43.859114+05:30');
INSERT INTO public.user_sessions VALUES (199, 4, '92d2f686-dbaf-4336-b6e5-ee1014c7caee', '2026-08-07 17:27:28.990128+05:30', '2026-08-02 21:10:06.169439+05:30', '2026-07-31 17:27:28.72323+05:30', '2026-07-31 17:55:31.564461+05:30');
INSERT INTO public.user_sessions VALUES (209, 4, '664ed947-4656-4f29-8b1a-3177986e4c5f', '2026-08-10 14:47:12.89609+05:30', NULL, '2026-08-03 14:47:12.897412+05:30', '2026-08-03 15:10:26.303863+05:30');
INSERT INTO public.user_sessions VALUES (211, 4, 'df03698f-c80b-4302-bc0f-4d10f6cc31f0', '2026-08-10 15:11:01.368993+05:30', NULL, '2026-08-03 15:11:01.114681+05:30', '2026-08-03 15:12:41.217354+05:30');
INSERT INTO public.user_sessions VALUES (213, 4, '08ca06f4-8513-4a3b-970b-455b34fbb13d', '2026-08-10 15:23:03.92245+05:30', '2026-08-03 15:55:53.755563+05:30', '2026-08-03 15:23:03.692266+05:30', '2026-08-03 15:55:53.757399+05:30');
INSERT INTO public.user_sessions VALUES (214, 4, '242372f6-56ca-499f-8851-e54d67bc5976', '2026-08-10 15:55:53.755563+05:30', '2026-08-03 16:39:32.223051+05:30', '2026-08-03 15:55:53.756975+05:30', '2026-08-03 15:56:14.352323+05:30');
INSERT INTO public.user_sessions VALUES (215, 4, 'c47b30ad-d049-4e32-b26d-ac9cba486a5a', '2026-08-10 16:13:22.917136+05:30', NULL, '2026-08-03 16:13:22.659993+05:30', '2026-08-03 16:13:23.106501+05:30');
INSERT INTO public.user_sessions VALUES (220, 4, 'bdc5dba7-2ab4-475e-aa2a-44f09db4d14f', '2026-08-10 18:12:16.049147+05:30', '2026-08-03 19:33:02.391986+05:30', '2026-08-03 18:12:15.799086+05:30', '2026-08-03 18:13:29.601113+05:30');
INSERT INTO public.user_sessions VALUES (222, 4, '7fc034a5-342b-4f72-ae20-ff5794afc4df', '2026-08-11 12:35:18.217052+05:30', '2026-08-04 13:13:00.469352+05:30', '2026-08-04 12:35:17.948816+05:30', '2026-08-04 12:40:00.822172+05:30');
INSERT INTO public.user_sessions VALUES (226, 4, '678ef678-af1d-4e5b-806e-7dc15d075258', '2026-08-11 18:44:06.718761+05:30', '2026-08-05 01:46:37.13021+05:30', '2026-08-04 18:44:06.453653+05:30', '2026-08-04 18:59:12.580222+05:30');
INSERT INTO public.user_sessions VALUES (228, 4, 'd722687b-6457-47f1-9f9c-09c43638db9a', '2026-08-12 12:12:31.5292+05:30', '2026-08-05 12:25:30.00851+05:30', '2026-08-05 12:12:31.272793+05:30', '2026-08-05 12:12:31.659627+05:30');
INSERT INTO public.user_sessions VALUES (233, 1, 'b37bdef8-a418-4822-bcfd-3fee99351883', '2026-08-12 14:38:46.295842+05:30', '2026-08-05 15:11:59.797673+05:30', '2026-08-05 14:38:46.042251+05:30', '2026-08-05 15:00:43.107301+05:30');
INSERT INTO public.user_sessions VALUES (223, 4, 'f21de2e0-0883-41ba-9e50-b278ba507574', '2026-08-11 13:28:59.633784+05:30', NULL, '2026-08-04 13:28:59.368039+05:30', '2026-08-04 13:35:58.457975+05:30');
INSERT INTO public.user_sessions VALUES (225, 4, '1c28dc72-d710-4bba-ac25-6e49efa87f64', '2026-08-11 15:50:10.632722+05:30', '2026-08-04 18:43:58.998435+05:30', '2026-08-04 15:50:10.364698+05:30', '2026-08-04 15:50:28.54406+05:30');
INSERT INTO public.user_sessions VALUES (224, 4, '307f6ed4-1f98-4db5-9da3-2032b273a4c1', '2026-08-11 15:04:22.169691+05:30', '2026-08-04 15:43:22.186257+05:30', '2026-08-04 15:04:21.906062+05:30', '2026-08-04 15:14:18.139948+05:30');
INSERT INTO public.user_sessions VALUES (243, 1, '2a8a8146-4b17-42c6-9dd1-c545bc19470a', '2026-08-13 12:25:58.666022+05:30', '2026-08-06 14:41:39.15233+05:30', '2026-08-06 12:25:58.408545+05:30', '2026-08-06 12:25:58.886864+05:30');
INSERT INTO public.user_sessions VALUES (231, 4, '6817d726-88ab-4f4f-8357-7895f891d9c5', '2026-08-12 13:57:16.0926+05:30', '2026-08-05 14:28:25.501953+05:30', '2026-08-05 13:57:15.835335+05:30', '2026-08-05 14:28:25.50483+05:30');
INSERT INTO public.user_sessions VALUES (221, 4, '717d8039-75ea-4b87-ad0d-c5245ac63e6f', '2026-08-11 11:57:08.946579+05:30', '2026-08-04 12:35:04.932269+05:30', '2026-08-04 11:57:08.694561+05:30', '2026-08-04 12:01:14.053097+05:30');
INSERT INTO public.user_sessions VALUES (244, 1, '6b7e8083-b604-47d0-9ea5-c47b4c75e9a6', '2026-08-13 12:52:42.56068+05:30', '2026-08-06 13:12:27.720359+05:30', '2026-08-06 12:52:42.150183+05:30', '2026-08-06 12:58:23.657948+05:30');
INSERT INTO public.user_sessions VALUES (240, 4, 'f5dc5267-cafc-482b-9802-b92a88d37b90', '2026-08-12 18:01:55.925189+05:30', '2026-08-05 18:15:29.801028+05:30', '2026-08-05 18:01:55.520831+05:30', '2026-08-05 18:01:56.318093+05:30');
INSERT INTO public.user_sessions VALUES (235, 4, '30c7abb2-32c6-4dff-8872-1ccad0213dd5', '2026-08-12 15:14:29.322743+05:30', '2026-08-05 15:35:41.05879+05:30', '2026-08-05 15:14:29.073441+05:30', '2026-08-05 15:21:24.583309+05:30');
INSERT INTO public.user_sessions VALUES (234, 1, 'b6638757-b014-471c-9fcc-a7ad3609a959', '2026-08-12 15:12:07.531883+05:30', '2026-08-05 15:40:11.516505+05:30', '2026-08-05 15:12:07.274363+05:30', '2026-08-05 15:12:27.027268+05:30');
INSERT INTO public.user_sessions VALUES (236, 1, '0a6b8f98-460d-409b-9067-d35e550e195e', '2026-08-12 15:52:03.818483+05:30', NULL, '2026-08-05 15:52:03.564362+05:30', '2026-08-05 15:53:16.483322+05:30');
INSERT INTO public.user_sessions VALUES (232, 4, 'fafc4f8e-bf49-40a6-9087-c832db4b6840', '2026-08-12 14:28:25.501953+05:30', '2026-08-05 15:14:20.314602+05:30', '2026-08-05 14:28:25.503928+05:30', '2026-08-05 14:38:07.562136+05:30');
INSERT INTO public.user_sessions VALUES (216, 4, '6b7f80aa-f49f-4fc3-a2cc-475126eab42e', '2026-08-10 16:39:40.67628+05:30', '2026-08-03 16:59:33.29149+05:30', '2026-08-03 16:39:40.419542+05:30', '2026-08-03 16:39:42.597668+05:30');
INSERT INTO public.user_sessions VALUES (251, 1, '91211f8b-254d-4ff3-ae3c-38eb333b87fd', '2026-08-13 15:29:24.543732+05:30', '2026-08-06 16:19:50.945334+05:30', '2026-08-06 15:29:24.156384+05:30', '2026-08-06 15:44:25.996063+05:30');
INSERT INTO public.user_sessions VALUES (241, 4, '51a3d59f-6e5d-4ddd-a46c-bffb7cf198b3', '2026-08-12 18:18:10.976723+05:30', '2026-08-05 19:02:23.264825+05:30', '2026-08-05 18:18:10.581912+05:30', '2026-08-05 18:39:08.775974+05:30');
INSERT INTO public.user_sessions VALUES (247, 4, '7dfc2d39-2515-4c97-9905-0a3ac7bff143', '2026-08-13 14:41:45.314908+05:30', '2026-08-06 15:07:18.208325+05:30', '2026-08-06 14:41:44.912668+05:30', '2026-08-06 14:50:59.63055+05:30');
INSERT INTO public.user_sessions VALUES (248, 1, 'be7c2848-eeb1-43ea-8c74-31860d714b0c', '2026-08-13 15:00:29.438118+05:30', '2026-08-06 15:15:50.386858+05:30', '2026-08-06 15:00:29.035465+05:30', '2026-08-06 15:00:51.463507+05:30');
INSERT INTO public.user_sessions VALUES (249, 1, '902e4225-2992-4100-89d0-9c9e36f4a3f4', '2026-08-13 15:16:08.978777+05:30', NULL, '2026-08-06 15:16:08.574999+05:30', '2026-08-06 15:29:15.993871+05:30');
INSERT INTO public.user_sessions VALUES (239, 1, 'd00e9d9e-0321-4a16-a700-018862869a5a', '2026-08-12 17:50:02.47245+05:30', NULL, '2026-08-05 17:50:02.074273+05:30', '2026-08-05 17:59:33.275193+05:30');
INSERT INTO public.user_sessions VALUES (246, 1, '0eca7691-d543-4553-9d57-8f3612c62b19', '2026-08-13 14:38:18.543674+05:30', '2026-08-06 15:00:18.132389+05:30', '2026-08-06 14:38:18.144538+05:30', '2026-08-06 14:49:14.688842+05:30');
INSERT INTO public.user_sessions VALUES (218, 4, '4f875080-44d0-461c-b9f0-f643c4f2c3f1', '2026-08-10 17:04:59.279553+05:30', NULL, '2026-08-03 17:04:59.020023+05:30', '2026-08-03 17:21:18.618865+05:30');
INSERT INTO public.user_sessions VALUES (217, 4, 'e225de7d-38fe-46b8-b826-52b189fd4370', '2026-08-10 16:59:47.690897+05:30', NULL, '2026-08-03 16:59:47.430905+05:30', '2026-08-03 17:04:26.843661+05:30');
INSERT INTO public.user_sessions VALUES (227, 4, '84270a2e-46c6-49dd-8695-2d3e574f72fe', '2026-08-12 11:29:00.217626+05:30', '2026-08-05 12:07:18.175332+05:30', '2026-08-05 11:28:59.958858+05:30', '2026-08-05 11:37:49.059924+05:30');
INSERT INTO public.user_sessions VALUES (253, 4, 'd6a7f576-1405-47ee-a1b8-843a419fea23', '2026-08-13 16:20:09.754849+05:30', NULL, '2026-08-06 16:20:09.356575+05:30', '2026-08-06 16:20:19.669756+05:30');
INSERT INTO public.user_sessions VALUES (238, 1, 'd22f6c48-be2d-45c1-991e-48acdec39630', '2026-08-12 16:32:23.710333+05:30', NULL, '2026-08-05 16:32:23.270979+05:30', '2026-08-05 16:32:23.710333+05:30');
INSERT INTO public.user_sessions VALUES (237, 4, '8523ac85-98ec-444a-9af1-e12380693134', '2026-08-12 15:58:05.168348+05:30', '2026-08-05 16:48:11.575432+05:30', '2026-08-05 15:58:04.877781+05:30', '2026-08-05 16:15:23.17788+05:30');
INSERT INTO public.user_sessions VALUES (229, 4, 'ae424737-5ed6-4f3a-a8fc-e87fdc6ff68d', '2026-08-12 12:28:50.538964+05:30', '2026-08-05 12:48:58.990168+05:30', '2026-08-05 12:28:50.278261+05:30', '2026-08-05 12:32:07.920685+05:30');
INSERT INTO public.user_sessions VALUES (230, 4, '81abc8f1-59c5-4d44-a435-f9d2b92a507f', '2026-08-12 12:49:11.843114+05:30', NULL, '2026-08-05 12:49:11.586287+05:30', '2026-08-05 13:14:59.031783+05:30');
INSERT INTO public.user_sessions VALUES (242, 4, 'bc0e01a4-a0b3-48ce-99f4-532eac73bcc3', '2026-08-13 11:57:30.09831+05:30', '2026-08-06 12:25:30.657815+05:30', '2026-08-06 11:57:29.697865+05:30', '2026-08-06 11:57:30.564422+05:30');
INSERT INTO public.user_sessions VALUES (245, 1, '9a3cd653-0414-4b7a-b3a4-ae53bbcfd6dc', '2026-08-13 13:12:36.285449+05:30', '2026-08-06 14:37:58.766728+05:30', '2026-08-06 13:12:35.878438+05:30', '2026-08-06 13:12:55.488262+05:30');
INSERT INTO public.user_sessions VALUES (252, 1, '06f93cc7-4b99-4397-ab5a-6c1f5cc5ba75', '2026-08-13 16:19:54.342125+05:30', NULL, '2026-08-06 16:19:53.934534+05:30', '2026-08-06 16:19:56.891166+05:30');
INSERT INTO public.user_sessions VALUES (250, 4, 'ab6c0ebb-0f1f-4bc0-ae1d-dc4105bd0283', '2026-08-13 15:19:52.644858+05:30', '2026-08-06 15:40:53.446174+05:30', '2026-08-06 15:19:52.24185+05:30', '2026-08-06 15:19:53.56381+05:30');


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.users VALUES (2, 'manager@acme.com', '$2b$12$vYJQkYn/c4nhjsYA7P4fGeFdtBnHtRCQhWdLXdVDAgL7O5TDM5vfe', '2026-07-15 17:44:19.256388+05:30', false, '2026-07-15 17:44:19.491865+05:30', 'Alice Manager', '555-0101', true, '2026-07-15 17:44:19.256388+05:30', 'manager');
INSERT INTO public.users VALUES (3, 'clerk@acme.com', '$2b$12$52Xx/P7AUox04tSy4YvhpekGlZQU9zcelyNq9FFkuznd/FLZ79ReW', '2026-07-15 17:44:19.72925+05:30', false, '2026-07-15 17:44:19.728583+05:30', 'Bob Clerk', '555-0102', true, '2026-07-15 17:44:19.72925+05:30', 'clerk');
INSERT INTO public.users VALUES (5, 'shubham@wi.com', '$2b$12$OTOjWG8Sz36v6wuta.mWCuEFR3R4RZurd7opkLvgDu0e5z3gQXljC', '2026-07-31 04:18:18.337073+05:30', false, '2026-07-31 04:18:18.34452+05:30', 'shubham4', '9000000212', true, '2026-07-31 04:20:45.155522+05:30', 'shubham32');
INSERT INTO public.users VALUES (4, 'operator@acme.com', '$2b$12$JRuPD2mFo0.vfCqWV0XuFuaIWCsPN8XRc3O5.chNa8xnxs2cT4ODW', '2026-07-15 17:44:19.956307+05:30', false, '2026-07-15 17:44:19.95578+05:30', 'Charlie Operator', '9011011070', true, '2026-07-31 04:21:57.704982+05:30', 'operator');
INSERT INTO public.users VALUES (6, 'rashi.magar@gmail.com', '$2b$12$nuDhsMaPu4MB4n/hOcRk..UBuFNpCfCMyGxfoR7WwXCYv3isDKa7O', '2026-07-31 13:37:58.518648+05:30', false, '2026-07-31 13:37:58.538142+05:30', 'Rashi Magar', '6745873455', true, '2026-07-31 16:23:19.871638+05:30', 'Rashi');
INSERT INTO public.users VALUES (1, 'shubham@admin.com', '$2b$12$UJW3Wkl3wxcdDg3uD0dnUOvcBbFIHla5s1M/uOmYdJHAkSC5rsGjO', '2026-07-15 16:36:49.80699+05:30', true, '2026-07-30 16:22:48.431489+05:30', 'shubham', '9011311233', true, '2026-08-03 17:51:42.017012+05:30', 'shubham');


--
-- Data for Name: warehouse_code_scan_history; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_code_scan_history VALUES ('721b7aa6-87df-4c72-944e-dfb2a5c1a5cd', 'PUTAWAY', 'MATERIAL_QR', 'MAT-GLOVES-L', 'putaway_material', 'MAT-GLOVES-L', 'putaway_material', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'MAT-GLOVES-L', true, 'Material QR validated for MAT-GLOVES-L.', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:34:28.716926+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('43223402-acf1-4cfc-b1d3-5aab6cdd2292', 'PUTAWAY', 'BIN', 'BIN-A2-2-04', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:34:29.769093+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('35ed49ee-2fe6-4720-ad15-e0b0a9985739', 'PUTAWAY', 'MATERIAL_QR', 'MAT-GLOVES-L', 'putaway_material', 'MAT-GLOVES-L', 'putaway_material', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'MAT-GLOVES-L', true, 'Material QR validated for MAT-GLOVES-L.', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:06.890542+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('dbf8859f-7a14-4864-a41e-bc7bb55272c6', 'PUTAWAY', 'BIN', 'SHUBH-BIN9001', 'bin', 'SHUBH-BIN9001', 'bin', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', true, 'Bin validated', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:53.754144+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('fb2a5d2f-c582-4663-92f5-9cbf7ad7dcc1', 'PUTAWAY', 'BIN', 'SHUBH-BIN9001', 'bin', 'SHUBH-BIN9001', 'bin', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', true, 'Bin validated', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:54.522935+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('60460da2-fb73-41c5-9264-fbc3123864f4', 'PUTAWAY', 'BIN', 'SHUBH-BIN9001', 'bin', 'SHUBH-BIN9001', 'bin', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', true, 'Bin validated', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:54.764163+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('6c6e486d-eb41-4417-bfe3-f2ad6ea97556', 'PUTAWAY', 'BIN', 'SHUBH-BIN9001', 'bin', 'SHUBH-BIN9001', 'bin', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', true, 'Bin validated', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:54.940953+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('be9cd126-466b-42af-a915-faf8557b7d35', 'PUTAWAY', 'BIN', 'SHUBH-BIN9001', 'bin', 'SHUBH-BIN9001', 'bin', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', true, 'Bin validated', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:55.148272+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('acc7e783-4310-49c1-b075-7a30a91a0e70', 'PUTAWAY', 'BIN', 'SHUBH-BIN9001', 'bin', 'SHUBH-BIN9001', 'bin', '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', 'SHUBH-BIN9001', true, 'Bin validated', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-22 12:44:55.339723+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('90939676-6799-4302-a894-ce6b8359decf', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-22 13:04:10.127573+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('3b9db069-31b7-49da-b360-adcbe4327440', 'PUTAWAY', 'BIN', 'BIN-A2-2-01', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-22 13:04:36.252774+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('c25cd65e-b841-4065-af08-41ff4696a289', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-22 13:05:36.738284+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('49614ac4-2206-41f6-804d-871af166a21a', 'PUTAWAY', 'BIN', 'BIN-223344-22', 'bin', 'BIN-223344-22', 'bin', '5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'BIN-223344-22', true, 'Bin validated', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-22 13:06:24.173539+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('156b905c-aaa8-4be9-862f-7dd345144b9f', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-22 13:06:56.181472+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('a0b1677c-d69a-4a17-ab1d-3f8269a32cc6', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-24 14:44:39.125379+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b9283f2f-8fdf-44da-89ea-a3a5e3c9f1d6', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 11:17:09.503343+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('a9dc03a1-8e99-4525-9110-fde6202aa1af', 'PUTAWAY', 'MATERIAL_QR', 'MAT-GLOVES-L', 'putaway_material', 'MAT-GLOVES-L', 'putaway_material', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'MAT-GLOVES-L', true, 'Material QR validated for MAT-GLOVES-L.', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'e5350938-3537-48dd-916b-dd2dfa795fb5', '{"source": "warehouse_tasks.scan"}', '2026-07-27 11:21:09.906372+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('17b95c18-5005-4671-b6f7-55c6668fb6d9', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 12:43:27.332944+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('c7e2ef61-e77a-4251-b7c4-722b76ab61d4', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 16:04:32.698133+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('293c1b75-9087-40c3-81ad-07fed6918b22', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 16:05:26.478977+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('c0b28faf-c431-4a4a-addc-f8982c1c6c6d', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 16:08:10.203046+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('0fbd76c1-39f6-476f-b25e-fc632f31f668', 'PUTAWAY', 'BIN', 'BIN-C1-2-04', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 17:20:37.192564+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('38977f72-a00e-4611-8057-cb2170850e09', 'PUTAWAY', 'BIN', 'BIN-A2-1-05', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', '137fbe4d-e8d9-4046-9184-75463b83b6da', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '{"source": "warehouse_tasks.scan"}', '2026-07-27 17:56:35.325934+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('829b6856-b95a-4b67-b365-9a54337d61ef', 'PUTAWAY', 'BIN', 'BIN-123332', 'bin', 'BIN-123332', 'bin', '4b39e2d5-b44f-43df-b34b-c0557a175ffe', 'BIN-123332', true, 'Bin validated', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:22:48.173802+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('9e1b0b0e-4d69-4238-912f-ae9980b0d51b', 'PUTAWAY', 'BIN', 'BIN-123332', 'bin', 'BIN-123332', 'bin', '4b39e2d5-b44f-43df-b34b-c0557a175ffe', 'BIN-123332', true, 'Bin validated', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:22:49.028059+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('deebe7d5-f80a-478f-b9d9-720a8d3ea236', 'PUTAWAY', 'BIN', 'BIN-123332', 'bin', 'BIN-123332', 'bin', '4b39e2d5-b44f-43df-b34b-c0557a175ffe', 'BIN-123332', true, 'Bin validated', '3a405691-8e71-47de-bc0c-a8005f8969e0', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:22:50.585515+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('a2e9fb00-c0a8-4245-a887-860077ff53e6', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:25:11.626126+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('f9e7de52-1f0e-4dce-8c8b-fd200363fde8', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:25:14.631376+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ea35430e-2b8f-40c0-bdea-1318c0a14087', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:25:15.613725+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('f02e19cd-e9e3-420d-9ae5-9e2440f6604d', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:25:41.860764+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b7ab149f-29aa-461b-929e-11345d2e81b7', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:25:42.826354+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('024ce212-5b0d-4cde-b3ae-db46884c3aa8', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:26:09.292513+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('e54a719d-2f8c-4450-b5b2-6b8cdaf3925e', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:26:15.792664+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('368a6d11-85f9-4dd2-aeb6-b304eb3cf09f', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:26:13.626875+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('2a4835af-13de-41dd-b2b5-9bea5f053e74', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '137fbe4d-e8d9-4046-9184-75463b83b6da', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:30:44.594306+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('61793d23-f6c8-4a69-8237-cb2fc374ccee', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:26:14.649907+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('065e6899-732a-4373-9ff2-ba426e333684', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:26:15.15086+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('e0597826-a2d2-4b83-8f61-ca097dd41940', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:26:15.570318+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('500b8519-4609-4f7c-8bfb-e726b6d650ac', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '137fbe4d-e8d9-4046-9184-75463b83b6da', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:30:30.022136+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('721abeea-2473-4b29-9305-24c98440341c', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '137fbe4d-e8d9-4046-9184-75463b83b6da', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:30:31.008416+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('8836c3be-1fd4-40d1-9c92-e65d929537d0', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '137fbe4d-e8d9-4046-9184-75463b83b6da', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:30:53.06392+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('e34fa0bd-6289-4a4f-b39a-c6b1875e1e0c', 'PUTAWAY', 'MATERIAL_QR', 'MAT-CB-10', 'putaway_material', 'MAT-CB-10', 'putaway_material', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '137fbe4d-e8d9-4046-9184-75463b83b6da', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '{"source": "warehouse_tasks.scan"}', '2026-07-27 18:33:27.447937+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('40d4ab6b-cfb9-4b9d-9bac-5a6bbe5da2cf', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Scan the serial QR from the physical label for this GR line.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:42:54.439917+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ef1fd47b-6da0-4d47-9cc4-685b79cffbf4', 'PUTAWAY', 'SERIAL_QR', 'SN-G002-10-001', NULL, NULL, NULL, NULL, NULL, false, 'Scan the serial QR from the physical label for this GR line.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:44:56.651488+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('977552bf-c4a4-4df8-89c6-14cb9192af82', 'PUTAWAY', 'SERIAL_QR', 'SN-G002-10-001', NULL, NULL, NULL, NULL, NULL, false, 'Scan the serial QR from the physical label for this GR line.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:44:59.784509+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b0549317-afde-40c5-9084-6fd716dd5167', 'PUTAWAY', 'SERIAL_QR', 'SN-G002-10-001', NULL, NULL, NULL, NULL, NULL, false, 'Scan the serial QR from the physical label for this GR line.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:45:44.977656+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('5a69ffb0-fc82-4ce6-9a9a-a23cdd44251f', 'PUTAWAY', 'SERIAL_QR', 'SN-G002-10-001', 'putaway_serial', 'SN-G002-10-001', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SN-G002-10-001', true, 'Serial ''SN-G002-10-001'' validated (1/10).', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:48:21.744881+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('87b616d9-5f5e-4049-b1e2-5aa4eed78556', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:48:57.942023+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('5fe2d49f-dd8f-4d88-97c2-b230c0cd3b30', 'PUTAWAY', 'SERIAL_QR', 'SN-G002-10-009', 'putaway_serial', 'SN-G002-10-009', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SN-G002-10-009', true, 'Serial ''SN-G002-10-009'' validated (2/10).', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:51:28.106545+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('42388ad1-a483-475c-aae1-0ee6f3473ec2', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:51:34.819976+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('fc63c063-1fb4-4a32-8d22-bd039f0f48a1', 'PUTAWAY', 'SERIAL_QR', 'SN-G002-10-004', 'putaway_serial', 'SN-G002-10-004', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SN-G002-10-004', true, 'Serial ''SN-G002-10-004'' validated (3/10).', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:52:41.855474+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('1ee2d4fc-2c30-4c31-ac2f-9cef2d52f499', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-28 12:52:44.784004+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('24c7ebf0-6460-41fa-92a0-c91b2eb9e62b', 'PUTAWAY', 'MATERIAL_QR', 'MAT-002', 'putaway_material', 'MAT-002', 'putaway_material', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'MAT-002', true, 'Material QR validated for MAT-002.', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '{"source": "warehouse_tasks.scan"}', '2026-07-30 18:21:51.905935+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('15c97f09-f04f-4303-8a2c-17ee72f459f6', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '{"source": "warehouse_tasks.scan"}', '2026-07-30 18:22:18.850929+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('8592c0dc-95de-4d69-bafe-361c130b440a', 'PUTAWAY', 'MATERIAL_QR', 'MAT-002', 'putaway_material', 'MAT-002', 'putaway_material', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'MAT-002', true, 'Material QR validated for MAT-002.', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:29:56.851417+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('09e5f15c-7fb4-40ee-a390-f00c814b46d4', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', 'putaway_serial', 'MAT-CB-10', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Serial ''MAT-CB-10'' validated (4/10).', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:57:55.036194+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('45d9eacb-623f-4c2e-8cbd-8f2f7e49854c', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:57:56.674819+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ea7c2819-71e8-4794-96ee-ca836d72c5be', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:58:15.204726+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('29f177f5-8f1c-45ba-b22d-dcc5d37ad270', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', 'putaway_serial', 'MAT-CB-10', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Serial ''MAT-CB-10'' validated (1/11000).', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:58:54.133903+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b2fc2256-968e-4461-a57b-1d23ebe5025e', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:58:55.899053+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('d31fc363-e022-4e7d-bdd5-5145eaa199ba', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:59:28.64624+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('418679c5-538c-49cb-9a90-4d31662d1a6d', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:59:30.490112+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b309a425-94be-4dee-abc7-2890187495db', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 04:59:41.28103+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('0538d349-5f96-4ec7-b58f-d13014bdcc80', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 05:00:00.231506+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('bdad9519-5492-4a47-bcfc-a078d173089b', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 05:00:00.913578+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b85c22b6-1004-40a2-b830-c85124453797', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '112ca953-ff2a-4819-a9df-0387f9558dd7', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '{"source": "warehouse_tasks.scan"}', '2026-07-31 05:00:11.388992+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('330270e6-9362-4411-bf4f-e3d276f3d53f', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 05:00:33.860905+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('4cad4b2d-4808-4b25-9d15-0490038f05cf', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 05:00:35.5193+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ef0f5011-1e73-4c88-9e03-321a30721110', 'PUTAWAY', 'MATERIAL_QR', 'MAT-001', 'putaway_material', 'MAT-001', 'putaway_material', '075d6ada-35be-4538-938b-014afd7fb91f', 'MAT-001', true, 'Material QR validated for MAT-001.', '87c4099f-88ca-4f28-aff3-989e0a41eb4c', 'a513150f-9be5-4395-b536-13fb6b375d83', '{"source": "warehouse_tasks.scan"}', '2026-07-31 05:01:04.544987+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('470ce7e0-95ff-4ec2-86bb-1f22d3d0b198', 'PUTAWAY', 'MATERIAL_QR', 'MAT-002', 'putaway_material', 'MAT-002', 'putaway_material', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'MAT-002', true, 'Material QR validated for MAT-002.', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:23:38.084287+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('cac46fa1-07e1-4544-979f-4364711f6406', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:23:39.421883+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ffe53fbe-c624-46f5-86dd-d90c30673cc5', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:23:56.16419+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('dfcd6e9c-c572-4ebc-b065-161d1f228a75', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'a02191b4-3d1d-4323-940b-d61438d6d355', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:24:00.673659+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('fdedd370-83f3-4042-9804-6468e042a748', 'PUTAWAY', 'SERIAL_QR', 'MAT-GLOVES-L', 'putaway_serial', 'MAT-GLOVES-L', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'MAT-GLOVES-L', true, 'Serial ''MAT-GLOVES-L'' validated (1/10).', '30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:24:32.898285+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('7f4007fb-3f64-4f67-bbc1-3141804fbd2b', 'PUTAWAY', 'BIN', 'BIN-A1-1-03', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', '30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:25:02.264541+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('df34405d-8153-4dbf-acbe-271f793e8158', 'PUTAWAY', 'BIN', 'BIN-223344-22', 'bin', 'BIN-223344-22', 'bin', '5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'BIN-223344-22', true, 'Bin validated', '30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '{"source": "warehouse_tasks.scan"}', '2026-07-31 10:25:32.803688+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('c7f9f604-72ae-4b93-8626-8f648e1efa75', 'PUTAWAY', 'MATERIAL_QR', 'MAT-001', 'putaway_material', 'MAT-001', 'putaway_material', '075d6ada-35be-4538-938b-014afd7fb91f', 'MAT-001', true, 'Material QR validated for MAT-001.', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:51:44.792567+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('30839523-0620-4c58-ab0f-14ec3c5252de', 'PUTAWAY', 'BIN', 'BIN-A1-1-01', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:51:46.105128+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('344dbb47-56b7-4ea6-b266-46b5474785e2', 'PUTAWAY', 'MATERIAL_QR', 'MAT-001', 'putaway_material', 'MAT-001', 'putaway_material', '075d6ada-35be-4538-938b-014afd7fb91f', 'MAT-001', true, 'Material QR validated for MAT-001.', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:52:18.209572+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b4de2195-6ab4-4f49-9848-615b34336579', 'PUTAWAY', 'BIN', 'BIN-A1-1-01', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:52:20.140017+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('29270995-7dac-4aa0-9204-7896a957a8ed', 'PUTAWAY', 'BIN', 'BIN-A1-1-01', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:52:45.33329+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('5cb292c5-43bc-44dd-b527-9f7d036f2e14', 'PUTAWAY', 'MATERIAL_QR', 'MAT-001', 'putaway_material', 'MAT-001', 'putaway_material', '075d6ada-35be-4538-938b-014afd7fb91f', 'MAT-001', true, 'Material QR validated for MAT-001.', 'e7fe0166-037c-4132-b78e-4da8828d0548', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:56:35.646559+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('0cbb97d0-0dde-4034-b530-c3d1a80c1e09', 'PUTAWAY', 'BIN', 'BIN-A1-1-01', 'bin', 'BIN-A1-1-01', 'bin', '6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', 'BIN-A1-1-01', true, 'Bin validated', 'e7fe0166-037c-4132-b78e-4da8828d0548', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '{"source": "warehouse_tasks.scan"}', '2026-07-31 13:56:37.755372+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('fef818a2-e959-4926-ab35-05e978fbb8c2', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', 'putaway_serial', 'MAT-CB-10', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'MAT-CB-10', true, 'Serial ''MAT-CB-10'' validated (1/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-03 14:24:10.1691+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('765732c0-4457-4dd0-86c2-54a8cef86d26', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-03 14:24:11.569536+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('215c2a7b-6a19-47c7-809d-b3a80fe377a0', 'PUTAWAY', 'SERIAL_QR', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-03 14:24:20.709738+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('380e2c29-be83-4550-aa5a-6730f0dd280e', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-007', 'putaway_serial', 'SERIAL NO SN-GRSHU10-007', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-007', true, 'Serial ''SERIAL NO SN-GRSHU10-007'' validated (2/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:08.550941+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ac76f302-f5de-4687-9f55-f00064043fab', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-007', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SERIAL NO SN-GRSHU10-007'' is already scanned for this PutAway task.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:10.109124+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('c2d05391-25d7-46ba-bfe4-c06802886a68', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-007', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SERIAL NO SN-GRSHU10-007'' is already scanned for this PutAway task.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:10.994754+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('db30afb2-0647-4d25-97b1-702b3158c723', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-001', 'putaway_serial', 'SERIAL NO SN-GRSHU10-001', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-001', true, 'Serial ''SERIAL NO SN-GRSHU10-001'' validated (3/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:20.354266+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('507c8167-69df-4fc0-ae15-c08ef73f3b4e', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-002', 'putaway_serial', 'SERIAL NO SN-GRSHU10-002', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-002', true, 'Serial ''SERIAL NO SN-GRSHU10-002'' validated (4/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:28.805944+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('17d82101-1716-40a8-b5c5-93cfa9f8b060', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-002', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SERIAL NO SN-GRSHU10-002'' is already scanned for this PutAway task.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:30.28291+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('63b44a68-aa7f-45f6-9c6f-17114bf1589f', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-003', 'putaway_serial', 'SERIAL NO SN-GRSHU10-003', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-003', true, 'Serial ''SERIAL NO SN-GRSHU10-003'' validated (5/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:33.557304+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('169ef6da-3842-4d52-9e42-d03086684202', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-004', 'putaway_serial', 'SERIAL NO SN-GRSHU10-004', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-004', true, 'Serial ''SERIAL NO SN-GRSHU10-004'' validated (6/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:37.303381+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('8576729a-7410-41d2-a033-106f41fbfa52', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-005', 'putaway_serial', 'SERIAL NO SN-GRSHU10-005', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-005', true, 'Serial ''SERIAL NO SN-GRSHU10-005'' validated (7/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:44.113327+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('ac7c381f-2976-4c87-a466-9894335a59fd', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-006', 'putaway_serial', 'SERIAL NO SN-GRSHU10-006', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-006', true, 'Serial ''SERIAL NO SN-GRSHU10-006'' validated (8/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:53.463105+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('848752f0-c483-4e91-bd09-25c76424ed34', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-008', 'putaway_serial', 'SERIAL NO SN-GRSHU10-008', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-008', true, 'Serial ''SERIAL NO SN-GRSHU10-008'' validated (9/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:46:57.947217+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('00f4d91e-99fb-4989-b05a-547649ae64d3', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-009', 'putaway_serial', 'SERIAL NO SN-GRSHU10-009', 'putaway_serial', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'SERIAL NO SN-GRSHU10-009', true, 'Serial ''SERIAL NO SN-GRSHU10-009'' validated (10/10).', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:47:01.957049+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('1ec419af-e124-43ce-916c-dddc18fa8baa', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-010', NULL, NULL, NULL, NULL, NULL, false, 'All 10 serial items have already been scanned.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:47:33.990614+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('5c350662-05c2-4324-9007-c55bb3968b81', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-002', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SERIAL NO SN-GRSHU10-002'' is already scanned for this PutAway task.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:48:00.968572+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('311f4da6-2a06-4364-86cb-e64397711ea7', 'PUTAWAY', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-010', NULL, NULL, NULL, NULL, NULL, false, 'All 10 serial items have already been scanned.', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:49:27.532982+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('d6092062-61f1-491d-b12c-d684c5e71301', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', '97942ae0-80a7-4613-a32b-e0ae74213432', '{"source": "warehouse_tasks.scan"}', '2026-08-04 18:49:34.034414+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('3ec8efb7-ab16-4d42-988a-019b972bbcfd', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-001', 'putaway_serial', 'SN-GRN-123321-10-001', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-001', true, 'Serial ''SN-GRN-123321-10-001'' validated (1/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:24.478622+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('7a7138a8-f1cf-4e80-9e07-17a9c4cd06e5', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-002', 'putaway_serial', 'SN-GRN-123321-10-002', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-002', true, 'Serial ''SN-GRN-123321-10-002'' validated (2/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:29.371568+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('0b659fb1-9729-4f96-bf86-a162023f26e4', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-003', 'putaway_serial', 'SN-GRN-123321-10-003', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-003', true, 'Serial ''SN-GRN-123321-10-003'' validated (3/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:35.701362+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('f3e9a7b0-cb2f-4b57-a03a-8e88f839bead', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-004', 'putaway_serial', 'SN-GRN-123321-10-004', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-004', true, 'Serial ''SN-GRN-123321-10-004'' validated (4/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:39.652389+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('3ee5eaa9-2333-4f91-bed5-b3177bf40d26', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-005', 'putaway_serial', 'SN-GRN-123321-10-005', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-005', true, 'Serial ''SN-GRN-123321-10-005'' validated (5/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:43.218207+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('c0b3e9b5-6c5e-40fa-b566-0efa285bab8b', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-006', 'putaway_serial', 'SN-GRN-123321-10-006', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-006', true, 'Serial ''SN-GRN-123321-10-006'' validated (6/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:46.762527+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b82e5af3-aac5-4e76-8faf-4f00bc80ba11', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-007', 'putaway_serial', 'SN-GRN-123321-10-007', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-007', true, 'Serial ''SN-GRN-123321-10-007'' validated (7/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:51.15116+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b6614cc4-0a42-4777-8340-9a66df4d5e45', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-008', 'putaway_serial', 'SN-GRN-123321-10-008', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-008', true, 'Serial ''SN-GRN-123321-10-008'' validated (8/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:55.62383+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('e3cb5182-2e98-4e54-b2ff-383f97f11f5e', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-009', 'putaway_serial', 'SN-GRN-123321-10-009', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-009', true, 'Serial ''SN-GRN-123321-10-009'' validated (9/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:30:58.949778+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('8aac1479-625d-4920-b65c-09f89ee92200', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-010', 'putaway_serial', 'SN-GRN-123321-10-010', 'putaway_serial', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'SN-GRN-123321-10-010', true, 'Serial ''SN-GRN-123321-10-010'' validated (10/10).', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:31:06.60334+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('72dd4a23-b311-4d5b-9fe5-1b71e38902ca', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-010', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SN-GRN-123321-10-010'' is already scanned for this PutAway task.', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:31:14.360451+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('16d07c9b-8583-4403-817c-dbf52394a6dc', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-01', NULL, NULL, NULL, NULL, NULL, false, 'All 10 serial items have already been scanned.', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:33:55.008597+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('03acc410-89ba-4cc1-8cdc-697b18058e30', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-0', NULL, NULL, NULL, NULL, NULL, false, 'All 10 serial items have already been scanned.', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:34:00.034892+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('b7b0df50-a42a-47a4-b46d-3b56156ab03c', 'PUTAWAY', 'SERIAL_QR', 'SN-GRN-123321-10-010', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SN-GRN-123321-10-010'' is already scanned for this PutAway task.', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:34:27.054279+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('9550ed4f-25cd-4088-a484-8e7e54f8c9ed', 'PUTAWAY', 'BIN', 'BIN-A2-2-03', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:34:55.976211+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('3f2250ba-9bfa-4cc8-b41d-49614b424509', 'PUTAWAY', 'BIN', 'BIN-A2-3-03', NULL, NULL, NULL, NULL, NULL, false, 'Destination bin must belong to the same warehouse as the selected GR.', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:35:49.870434+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('5545fb26-59c6-45bb-811f-b4ecf9b9c772', 'PUTAWAY', 'BIN', 'BIN-1224444', 'bin', 'BIN-1224444', 'bin', '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', 'BIN-1224444', true, 'Bin validated', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:36:37.042193+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('f5f0114e-6d4d-47aa-a00d-6b43113cd67c', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:37:13.698755+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('22c4a86c-843c-4667-a259-4831d5c5b70b', 'PUTAWAY', 'BIN', 'BIN-1112211', 'bin', 'BIN-1112211', 'bin', '0add029d-fb50-48cf-8f9b-385e8be18d88', 'BIN-1112211', true, 'Bin validated', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', '{"source": "warehouse_tasks.scan"}', '2026-08-05 14:37:27.574735+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('8d3ae3fc-5c23-4569-8359-9fe295e8d879', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-001', 'putaway_serial', 'SN-GR-103-10-001', 'putaway_serial', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'SN-GR-103-10-001', true, 'Serial ''SN-GR-103-10-001'' validated (1/10).', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:35:15.67633+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('0f5daf4f-4e0f-4756-bbf8-f72dcf95d634', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-002', 'putaway_serial', 'SN-GR-103-10-002', 'putaway_serial', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'SN-GR-103-10-002', true, 'Serial ''SN-GR-103-10-002'' validated (2/10).', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:35:23.511863+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('e7bc4ccb-0e2a-43e7-b195-cae22b3b7474', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-003', 'putaway_serial', 'SN-GR-103-10-003', 'putaway_serial', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'SN-GR-103-10-003', true, 'Serial ''SN-GR-103-10-003'' validated (3/10).', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:35:29.784956+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('543c3775-e789-42eb-a325-b639c306d7e4', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-004', 'putaway_serial', 'SN-GR-103-10-004', 'putaway_serial', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'SN-GR-103-10-004', true, 'Serial ''SN-GR-103-10-004'' validated (4/10).', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:35:32.921226+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('7811c267-e516-4cbb-8e80-e63de9b04ae7', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-005', 'putaway_serial', 'SN-GR-103-10-005', 'putaway_serial', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'SN-GR-103-10-005', true, 'Serial ''SN-GR-103-10-005'' validated (5/10).', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:35:36.672993+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('35a578f5-df17-4177-a27d-47743329bc87', 'PUTAWAY', 'BIN', 'BIN-111222', 'bin', 'BIN-111222', 'bin', '2c9baf33-5443-424a-9c30-b52c7fd78da1', 'BIN-111222', true, 'Bin validated', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:36:22.330461+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('56a7e573-3ab0-43d0-b84d-a9d43399825b', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-005', NULL, NULL, NULL, NULL, NULL, false, 'Serial ''SN-GR-103-10-005'' is already scanned for this PutAway task.', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:36:33.545171+05:30', 4);
INSERT INTO public.warehouse_code_scan_history VALUES ('379c1631-4cdc-407a-8ec0-25accfbda5a8', 'PUTAWAY', 'SERIAL_QR', 'SN-GR-103-10-006', 'putaway_serial', 'SN-GR-103-10-006', 'putaway_serial', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'SN-GR-103-10-006', true, 'Serial ''SN-GR-103-10-006'' validated (6/10).', '63724bda-5752-472b-b2f4-1298a7f41858', '512145ed-c76e-44b5-8706-5cd3e7d58c60', '{"source": "warehouse_tasks.scan"}', '2026-08-05 18:38:49.229852+05:30', 4);


--
-- Data for Name: warehouse_document_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_document_items VALUES ('168228d7-9d8b-4679-a561-1024f006725a', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', 20, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', 'dea11301-e8d8-4b01-80eb-1e3832d85c8b', NULL, NULL, NULL, NULL, NULL, 990.000, 990.000, 0.000, 'L', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-17 09:44:28.417982+05:30', '2026-07-17 09:44:28.417982+05:30');
INSERT INTO public.warehouse_document_items VALUES ('574d04a6-4be2-4c58-9180-7ef03634ae76', '88fab785-6f1f-4578-9eca-984e3d99d297', 1, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 'ec9e726d-0232-448a-a32c-77f662aeb76f', '6c514b5c-030d-4eba-b052-71d92ba9008e', 1, 1, 57.000, 57.000, 0.000, 'PR', '2b5fa984-9dfa-4652-b797-40c826cee856', NULL, NULL, 'OPEN', '{"created_via": "storage_location_transfer_api", "source_storage_location_code": "SL-BULK", "destination_storage_location_code": "SL-PICK", "destination_warehouse_code": "WH-MAIN"}', '2026-07-21 12:35:08.009112+05:30', '2026-07-21 12:35:08.009112+05:30');
INSERT INTO public.warehouse_document_items VALUES ('3386c7f5-f555-4f92-97c8-c76f8bcc8aa1', '43d50c30-05d5-4810-91e6-69c202d73de0', 1, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 'ec9e726d-0232-448a-a32c-77f662aeb76f', 'fe027af0-641a-4a45-9b53-da340a94421f', 1, 1, 57.000, 57.000, 0.000, 'PR', '2b5fa984-9dfa-4652-b797-40c826cee856', NULL, NULL, 'OPEN', '{"created_via": "storage_location_transfer_api", "source_storage_location_code": "SL-BULK", "destination_storage_location_code": "SL-PICK", "destination_warehouse_code": "WH-MAIN"}', '2026-07-21 12:39:20.966636+05:30', '2026-07-21 12:39:20.966636+05:30');
INSERT INTO public.warehouse_document_items VALUES ('bb8ade22-990d-4615-8fec-402512f317e9', 'b4f3444a-20f6-45f2-a59d-1c6aecbfd5de', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, '6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', NULL, 13, NULL, 10.000, 10.000, 10.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'COMPLETED', '{"warehouse_order_item_id": "52678649-73a1-4f4a-9b1d-b4e8bf32f705", "warehouse_order_line_no": 10}', '2026-07-21 14:41:16.216429+05:30', '2026-07-21 16:25:49.274329+05:30');
INSERT INTO public.warehouse_document_items VALUES ('75822652-2cf4-49b4-a5c2-38229ed9b05a', 'b2d955f0-d368-4317-bd25-9adecdb7fd0c', 10, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, NULL, 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', NULL, 13, NULL, 10.000, 10.000, 10.000, 'L', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'COMPLETED', '{"warehouse_reservation_item_id": "e8b51d3d-f985-42a5-81b5-befb56d758db", "warehouse_reservation_line_no": 10}', '2026-07-21 16:28:55.577483+05:30', '2026-07-21 16:34:23.850727+05:30');
INSERT INTO public.warehouse_document_items VALUES ('cb70511a-8743-4c5e-80f8-4fc6b8f7df4a', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'df657bf9-c32c-4257-afeb-038174c1b5fe', '15eafff4-d6bd-4c0d-a945-7840550c795e', NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.warehouse_document_items VALUES ('6664a60a-c783-4fe8-a0c3-8f475fcede8e', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 20, '7f759cf9-8b21-4728-87dc-f09559c7097d', '190b09b7-b4ff-41be-b8fd-b500ecdbd897', 'e5bfa63a-e4cf-44de-8ad6-186422cae69a', NULL, NULL, NULL, NULL, 20.000, 20.000, 0.000, 'KG', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.warehouse_document_items VALUES ('c4c9f635-3811-447a-90ec-fe305fe70111', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 30, '6c8965d3-df4c-4e32-867b-b2b3472150fd', '8d01237b-fa00-40ec-9928-98aa622a51c7', '93bbf80b-a853-4c67-a504-21775bed89e2', NULL, NULL, NULL, NULL, 50.000, 50.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '30', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.warehouse_document_items VALUES ('74b2c566-fd2f-4edf-b260-91c5902174e4', 'd979016c-4f44-4d53-ad35-f3dff8c81b6c', 10, '69d0ae77-dbb1-438e-9351-8c27e9302bfd', '940dae5e-3cc7-41ed-b404-fee856096060', NULL, NULL, NULL, NULL, NULL, 1000.000, 1000.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:13:22.722652+05:30', '2026-07-22 12:13:22.722652+05:30');
INSERT INTO public.warehouse_document_items VALUES ('5a17d92e-fb62-4978-9917-53f77ce89513', 'd979016c-4f44-4d53-ad35-f3dff8c81b6c', 20, 'ce42d575-a536-417a-9b0a-f949097eaec1', 'c2bcffd8-c6e7-43a9-9c0b-5448d12561a3', NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:13:22.722652+05:30', '2026-07-22 12:13:22.722652+05:30');
INSERT INTO public.warehouse_document_items VALUES ('6fc4b09c-d4fa-4204-ae73-c9ec66642113', '505a2210-977a-491f-806f-ddf270f70988', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '8d0dfbb6-bca1-482f-b1b6-c087cb214ab6', NULL, NULL, NULL, NULL, NULL, 1000.000, 1000.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:19:06.675397+05:30', '2026-07-22 12:19:06.675397+05:30');
INSERT INTO public.warehouse_document_items VALUES ('8f96a7e5-7a49-4495-8ed8-0ac9492892d0', 'c2b5fea2-44de-489b-8605-1fb5126080fb', 10, '126be7d1-ec60-4c2e-b624-ae4dc85a6380', '7fe5e010-5e3b-4be2-9c5a-ccd2656dd043', NULL, NULL, NULL, NULL, NULL, 1000.000, 1000.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:22:00.879164+05:30', '2026-07-22 12:22:00.879164+05:30');
INSERT INTO public.warehouse_document_items VALUES ('21f0d823-ea79-4bd4-9019-8947b8c2eda9', '40bd4e69-9507-4a62-ba71-9dd400954c6b', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '951973d4-6520-400e-a539-46334e48305e', NULL, NULL, NULL, NULL, NULL, 11000.000, 11000.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:27:19.348312+05:30', '2026-07-22 12:27:19.348312+05:30');
INSERT INTO public.warehouse_document_items VALUES ('a904efa8-20d0-4156-b39e-9d4ef090885e', 'e5350938-3537-48dd-916b-dd2dfa795fb5', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', NULL, NULL, '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', NULL, NULL, 10000.000, 10000.000, 10000.000, 'PR', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'COMPLETED', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 12:32:56.196726+05:30', '2026-07-22 12:44:56.374335+05:30');
INSERT INTO public.warehouse_document_items VALUES ('3cc50822-eabe-4a83-be4b-8f73781070bd', '8f6ee81a-6600-44e4-a593-66ece424e6d3', 20, '7f759cf9-8b21-4728-87dc-f09559c7097d', '9e11a90a-097c-4db9-877a-126317c51a33', '2abf1142-e8c9-4284-9cb6-ed57eca0101e', NULL, NULL, NULL, NULL, 20.000, 20.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.warehouse_document_items VALUES ('e8f25227-7f42-499f-9899-2376c5115840', '8f6ee81a-6600-44e4-a593-66ece424e6d3', 30, '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'a698337d-3b5b-4350-91a7-e2b0de4058c4', 'e9c17ec2-b866-4fe2-9c15-5fccbf0496fc', NULL, NULL, NULL, NULL, 20.000, 20.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '30', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.warehouse_document_items VALUES ('db67d8cb-6773-457a-870a-a49ba44ee93c', '8f6ee81a-6600-44e4-a593-66ece424e6d3', 40, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', '0425eda3-d47c-4643-b01c-e8c2a781919a', 'f8a505f5-2db5-489b-a7ad-f04a2eab7bf0', NULL, NULL, NULL, NULL, 30.000, 30.000, 0.000, 'L', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '40', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:03:12.575706+05:30');
INSERT INTO public.warehouse_document_items VALUES ('77ed3025-8131-4076-8dd4-014db0c18b14', '8f6ee81a-6600-44e4-a593-66ece424e6d3', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', '7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', NULL, '5aa1d370-ccea-4a49-8a11-6b8dffd63317', NULL, NULL, 10.000, 10.000, 10.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'COMPLETED', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:06:29.27972+05:30');
INSERT INTO public.warehouse_document_items VALUES ('b3d291d8-1752-4ede-b315-25e6ca84437f', '2fb544a2-2e9f-4185-93b4-74041031f483', 1, '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', NULL, 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', '0add029d-fb50-48cf-8f9b-385e8be18d88', 13, 13, 10000.000, 10000.000, 0.000, 'PR', '2b5fa984-9dfa-4652-b797-40c826cee856', NULL, NULL, 'OPEN', '{"created_via": "storage_location_transfer_api", "source_storage_location_code": "SL-COLD", "destination_storage_location_code": "WWIL-2333", "destination_warehouse_code": "WH-COLD"}', '2026-07-23 14:52:26.395077+05:30', '2026-07-23 14:52:26.395077+05:30');
INSERT INTO public.warehouse_document_items VALUES ('9a66865e-08bc-4c15-ab4c-789889d21350', '6587c3b5-54b5-4c86-bd75-71483dca7236', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', NULL, 13, NULL, 20.000, 20.000, 20.000, 'PR', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'COMPLETED', '{"warehouse_order_item_id": "ffa11aee-f8c3-492a-8197-49f7eb66ecc7", "warehouse_order_line_no": 10}', '2026-07-23 14:54:47.329369+05:30', '2026-07-23 14:56:19.234601+05:30');
INSERT INTO public.warehouse_document_items VALUES ('a93ce977-c19a-4522-bec8-5338e1555750', 'a834c557-d18c-4d0a-9ec9-95353e1d4084', 10, '24ff9447-757c-4b9d-b63e-8ad6078c41bd', 'd97a369b-7904-4074-9791-4223894e7b9e', 'af94b40b-0c4d-4dc4-a702-a17dcc89585b', NULL, NULL, NULL, NULL, 250.500, 250.500, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'Item comment from SAP ERP', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-24 10:33:08.83673+05:30', '2026-07-24 10:33:08.83673+05:30');
INSERT INTO public.warehouse_document_items VALUES ('48e21cb3-7022-4509-874f-c074ba304e08', 'a513150f-9be5-4395-b536-13fb6b375d83', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 'da107378-e7a8-4b1b-a320-7114f47975ae', 'c44aa0ae-6c9d-483c-b347-54af88dcf12c', NULL, NULL, NULL, NULL, 200.000, 200.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'Item 1', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.warehouse_document_items VALUES ('ac50ae9d-9d33-436e-8a0c-fb54c0cc8dee', 'a513150f-9be5-4395-b536-13fb6b375d83', 20, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'c2cc74bb-b041-4fd7-b41a-a18d0c6cbcd6', '4f01c551-cce7-4939-8e47-4e61b30f0af1', NULL, NULL, NULL, NULL, 75.000, 75.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', 'Item 2', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.warehouse_document_items VALUES ('cb586507-a198-4a68-8def-86857755f826', 'e30cea51-a3a5-4a1a-b2c2-7f2b1558a02e', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 50.000, 50.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 16:45:53.907716+05:30', '2026-07-27 16:45:53.907716+05:30');
INSERT INTO public.warehouse_document_items VALUES ('ce8a991b-3ab8-4cfe-8609-e7df1246853f', '3c94cfac-71f1-4c36-8c86-a76105676d49', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '68a3f898-2761-4b2d-9110-d282e53e68fb', NULL, NULL, NULL, NULL, NULL, 100.000, 100.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'Item 10 note', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 17:01:43.54838+05:30', '2026-07-27 17:01:43.54838+05:30');
INSERT INTO public.warehouse_document_items VALUES ('ce173d73-a0a2-4b74-a19e-8ec7dd64fc2f', '51d88b70-47b1-4ebc-be04-0224df750a93', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 250.000, 250.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 17:03:06.505138+05:30', '2026-07-27 17:03:06.505138+05:30');
INSERT INTO public.warehouse_document_items VALUES ('65229efe-66c4-44ea-854b-40130ded55be', '916059df-cf56-44c2-acbd-f2381bb66f58', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 500.000, 500.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 17:03:06.534825+05:30', '2026-07-27 17:03:06.534825+05:30');
INSERT INTO public.warehouse_document_items VALUES ('c290f575-bb80-4c4d-b6db-c88d86a095af', '916059df-cf56-44c2-acbd-f2381bb66f58', 20, '73105cfe-3d2e-4c6f-9adb-1dbbe070de28', NULL, NULL, NULL, NULL, NULL, NULL, 300.000, 300.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 17:03:06.534825+05:30', '2026-07-27 17:03:06.534825+05:30');
INSERT INTO public.warehouse_document_items VALUES ('f9427538-aa4a-4d1d-acfc-5819734ff64f', '98e0818d-dcf1-4371-b6bf-af35b83f4a6b', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '73ebc22d-1ab9-4180-ab6a-0fb6f66d4c43', 'f0de9171-00ce-4e59-8b56-35320cb6c6f4', NULL, NULL, NULL, NULL, 50.000, 50.000, 0.000, 'DRUM', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'Quality Inspection Passed', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 17:04:17.465577+05:30', '2026-07-27 17:04:17.465577+05:30');
INSERT INTO public.warehouse_document_items VALUES ('9041dee2-f5d3-4ac8-96dd-1b3a3f8a2f39', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 1200.000, 1200.000, 0.000, 'PC', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-27 17:18:00.604465+05:30', '2026-07-27 17:18:00.604465+05:30');
INSERT INTO public.warehouse_document_items VALUES ('f8677cf0-cb77-48ab-9f96-b3f17382809a', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', NULL, NULL, 10.000, 10.000, 10.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'COMPLETED', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-17 09:44:28.417982+05:30', '2026-07-27 18:31:04.075907+05:30');
INSERT INTO public.warehouse_document_items VALUES ('8aa31fac-d151-4154-b382-e7ec3ee30e50', '58fe0aa5-4f78-46c0-86b8-c0fb6b34b846', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, '38727ad9-6d1e-489d-8929-24a0bade9e08', NULL, NULL, NULL, NULL, 30.000, 30.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 08:25:15.778815+05:30', '2026-07-28 08:25:15.778815+05:30');
INSERT INTO public.warehouse_document_items VALUES ('14973815-3214-46dc-bd13-53d2115b43dd', 'b8535b14-f3c5-4aee-925c-35ca9b9505d0', 10, '075d6ada-35be-4538-938b-014afd7fb91f', '640dc877-39d3-48a7-8c2f-5e527e9607a6', NULL, NULL, NULL, NULL, NULL, 30.000, 30.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 11:01:59.791356+05:30', '2026-07-28 11:01:59.791356+05:30');
INSERT INTO public.warehouse_document_items VALUES ('3b176bd8-8a37-4aac-b049-2b6e6b617f17', '1910f1d3-7eac-43fb-81fa-7371f21860ce', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 11:04:19.405883+05:30', '2026-07-28 11:04:19.405883+05:30');
INSERT INTO public.warehouse_document_items VALUES ('a2f3484d-6044-4449-b94c-f4615f6fd78c', '0fb680b4-569c-4188-90fa-dd70883f56b1', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 20.000, 20.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 11:09:00.704118+05:30', '2026-07-28 11:09:00.704118+05:30');
INSERT INTO public.warehouse_document_items VALUES ('bd733aed-82d7-42e4-ab87-9c67bffa54d2', 'fa629c98-7cd4-41cd-8415-7b8a68bab45c', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '76aa6f8c-5471-4057-843b-022817ebb255', NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 11:13:57.08775+05:30', '2026-07-28 11:13:57.08775+05:30');
INSERT INTO public.warehouse_document_items VALUES ('54067d47-dba9-47e6-ba66-7882d4e7a4de', '283c721e-80e7-45aa-bc84-af0d11bdb9a0', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 11:25:38.539503+05:30', '2026-07-28 11:25:38.539503+05:30');
INSERT INTO public.warehouse_document_items VALUES ('b135823a-1842-4cce-a468-ff28116bc263', 'd998f3ad-a274-461d-aee8-e34f5503e93e', 10, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "a598ef4c-be24-4784-bef8-1cda8753c6d5", "warehouse_order_line_no": 10}', '2026-07-28 13:12:37.490361+05:30', '2026-07-28 13:12:37.490361+05:30');
INSERT INTO public.warehouse_document_items VALUES ('c6acbe35-3cd3-4091-b385-7ba7fe24771a', '51e609e0-c1ed-4ee8-8a39-d07362a3d075', 10, '73105cfe-3d2e-4c6f-9adb-1dbbe070de28', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-07-30 18:20:08.165243+05:30', '2026-07-30 18:20:08.165243+05:30');
INSERT INTO public.warehouse_document_items VALUES ('80f262c1-f2ba-46a2-a6aa-34961bf88d8f', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', NULL, NULL, 80.000, 80.000, 80.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'COMPLETED', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": false, "is_batch_managed": true}', '2026-07-30 18:20:57.36292+05:30', '2026-07-30 18:22:21.151593+05:30');
INSERT INTO public.warehouse_document_items VALUES ('0c9b5641-11f6-46f4-8dee-2ad9b7cefad4', '08fa690e-5862-4dfa-a8e6-54352792b488', 10, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "ae635081-990e-4b8e-912e-7a63e9bde3af", "warehouse_order_line_no": 10}', '2026-07-30 18:24:13.15458+05:30', '2026-07-30 18:24:13.15458+05:30');
INSERT INTO public.warehouse_document_items VALUES ('197a1f21-0ba0-418b-b1fb-6611402dd1b7', '9424679c-44ff-474e-ae47-42a245a31daf', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 13, NULL, 50.000, 50.000, 50.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'COMPLETED', '{"warehouse_order_item_id": "7e13ec52-39ad-4ebb-877f-5af4cdafd4e0", "warehouse_order_line_no": 10}', '2026-07-30 18:26:24.529267+05:30', '2026-07-30 18:29:17.842199+05:30');
INSERT INTO public.warehouse_document_items VALUES ('095e8804-58d1-4d62-87d9-bff615bc87aa', '0d80a1a9-084f-4818-873a-e011d5c78817', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 13, NULL, 20.000, 20.000, 20.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'COMPLETED', '{"warehouse_order_item_id": "62d861d0-8e16-4e2c-bb68-ebe534fbd711", "warehouse_order_line_no": 10}', '2026-07-30 18:30:20.516143+05:30', '2026-07-30 18:32:44.170186+05:30');
INSERT INTO public.warehouse_document_items VALUES ('1a3bad3e-f505-48af-9e69-0f5553368fff', 'a0d8412d-8029-45d0-b50d-04e34e815cb6', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_reservation_item_id": "7539060b-672a-4d57-8afd-b60c8a718145", "warehouse_reservation_line_no": 10}', '2026-07-30 18:34:44.023063+05:30', '2026-07-30 18:34:44.023063+05:30');
INSERT INTO public.warehouse_document_items VALUES ('b41db350-95b8-41a9-ae5e-7a06d48d97f3', 'dc959d2c-f573-43d6-91a2-513dd84aa676', 10, '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'PR', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "fe81eac3-1b01-44dc-95ea-05255b02af5c", "warehouse_order_line_no": 10}', '2026-07-31 02:21:25.420517+05:30', '2026-07-31 02:21:25.420517+05:30');
INSERT INTO public.warehouse_document_items VALUES ('199c7bad-41f9-4f40-a5cf-503e7c5e4e18', 'fe1e461b-69ec-4009-b5f7-01237f326095', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 13, NULL, 20.000, 20.000, 10.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'IN_PROGRESS', '{"warehouse_reservation_item_id": "6f21a6c7-62cd-455b-ad74-771e2433690d", "warehouse_reservation_line_no": 10}', '2026-07-30 18:33:30.935791+05:30', '2026-07-31 02:57:48.584677+05:30');
INSERT INTO public.warehouse_document_items VALUES ('18fb6ac0-c5fe-484f-a284-bd5a43b8db72', '1272bd20-06b3-457f-b3f0-59617a59fd63', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 90.000, 90.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-07-31 03:36:46.057371+05:30', '2026-07-31 03:36:46.057371+05:30');
INSERT INTO public.warehouse_document_items VALUES ('ef80bb9c-1a4f-4fb1-a6ec-b41997592cba', '1272bd20-06b3-457f-b3f0-59617a59fd63', 20, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, NULL, NULL, NULL, 90.000, 90.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '20', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-07-31 03:36:46.057371+05:30', '2026-07-31 03:36:46.057371+05:30');
INSERT INTO public.warehouse_document_items VALUES ('0715f04c-4bc4-4fdd-a61b-c4dd84a808bf', '8180bb1b-7c31-4b93-9c25-71551e644cd7', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '0c97b9d9-275c-4f5f-80f0-8a78df70d19e', NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": false, "is_batch_managed": true}', '2026-07-31 03:50:05.463498+05:30', '2026-07-31 03:50:05.463498+05:30');
INSERT INTO public.warehouse_document_items VALUES ('80df39ef-eeac-40b1-bd6d-8ee704bf97e4', '5a389c74-deec-48c5-a459-851afd4ff717', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'PR', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-07-31 03:53:23.216907+05:30', '2026-07-31 03:53:23.216907+05:30');
INSERT INTO public.warehouse_document_items VALUES ('c0b5ad01-a88c-42fe-8dde-ad0866d1df71', '45179ffb-ddf9-4c73-b870-2e11523ea40a', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-07-31 03:57:17.435322+05:30', '2026-07-31 03:57:17.435322+05:30');
INSERT INTO public.warehouse_document_items VALUES ('ff818728-4d86-4387-893c-affc1d58ec6a', '54b127dc-b0df-4dcd-92cd-3884c646798e', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "b1d7d141-dbb9-4244-8a7b-b839c9f1ad49", "warehouse_order_line_no": 10}', '2026-07-31 04:47:55.344685+05:30', '2026-07-31 04:47:55.344685+05:30');
INSERT INTO public.warehouse_document_items VALUES ('afd34211-e592-4829-8e52-36459a60c0a8', 'a02191b4-3d1d-4323-940b-d61438d6d355', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 'd3ea31c4-f506-404b-9237-689733a096ca', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', NULL, NULL, 10.000, 10.000, 1.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'IN_PROGRESS', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-07-28 12:40:53.982794+05:30', '2026-07-31 04:57:58.782537+05:30');
INSERT INTO public.warehouse_document_items VALUES ('f6b7bb60-acac-4feb-a72e-dd0b56f32a39', '8a6a5bb4-9839-49b3-b824-86e1e5883cde', 10, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "65be178d-0d3d-4478-8ccf-1b59523166d3", "warehouse_order_line_no": 10}', '2026-07-31 10:17:39.445686+05:30', '2026-07-31 10:17:39.445686+05:30');
INSERT INTO public.warehouse_document_items VALUES ('2ef606a5-7dbf-42c5-aa6c-afcde484f104', 'd8bd40ca-ec4e-484e-a358-ab49f5778525', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, NULL, NULL, 13, NULL, 50.000, 50.000, 0.000, 'PR', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "df6e613a-033a-41d0-b2af-e3396ef07390", "warehouse_order_line_no": 10}', '2026-07-31 10:17:57.741878+05:30', '2026-07-31 10:17:57.741878+05:30');
INSERT INTO public.warehouse_document_items VALUES ('d6451987-b079-4641-ae4a-02f6cd533c5b', 'dc84c060-2232-459a-879a-4ea404f8809f', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, NULL, NULL, 13, NULL, 89.000, 89.000, 0.000, 'PR', '41f477ff-d250-42a0-ac84-fe5de6af6dd0', '10', NULL, 'OPEN', '{"warehouse_reservation_item_id": "74a15074-3c83-458e-974d-60447403ea32", "warehouse_reservation_line_no": 10}', '2026-07-31 10:20:24.40136+05:30', '2026-07-31 10:20:24.40136+05:30');
INSERT INTO public.warehouse_document_items VALUES ('8d21524c-545a-41c7-8bd7-1a2b85a88c5e', '5cd72485-64ea-4b8d-b901-83ee3eef2906', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, '5aa1d370-ccea-4a49-8a11-6b8dffd63317', NULL, NULL, 10.000, 10.000, 1.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'IN_PROGRESS', '{"source": "goods_receipt_popup", "po_item_id": null}', '2026-07-28 11:39:01.050589+05:30', '2026-07-31 10:25:34.786153+05:30');
INSERT INTO public.warehouse_document_items VALUES ('918310e4-c462-4bc6-a7f3-1e9c7c4535d7', 'e80baa19-e1a2-44e4-a7cd-02c829695497', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": false, "is_batch_managed": true}', '2026-07-31 13:50:47.981497+05:30', '2026-07-31 13:50:47.981497+05:30');
INSERT INTO public.warehouse_document_items VALUES ('6b1701cf-9c82-465f-a609-e7b4dc26a7f5', '92912368-55e8-4daf-b209-c2ad0e4bdff8', 10, '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', NULL, NULL, NULL, NULL, 40.000, 40.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": false, "is_batch_managed": true}', '2026-07-31 13:53:37.131551+05:30', '2026-07-31 13:53:37.131551+05:30');
INSERT INTO public.warehouse_document_items VALUES ('ce9dbf86-4ee9-44c7-a2a4-28458d88c7d4', '3569cc9e-dd5a-4685-9a55-e6fcf9f06068', 10, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "c8028dc8-71f4-42be-9d69-c079b837916c", "warehouse_order_line_no": 10}', '2026-07-31 13:57:32.391838+05:30', '2026-07-31 13:57:32.391838+05:30');
INSERT INTO public.warehouse_document_items VALUES ('5c8d8974-cf40-4540-8400-b1aa409753de', 'ce34379b-c2d9-4497-b12d-025b8c4bf823', 10, 'ad4982b7-3e25-4372-bf26-66420471fa41', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "0898d00e-5662-4060-b23f-0d99f97b5575", "warehouse_order_line_no": 10}', '2026-07-31 14:54:17.725335+05:30', '2026-07-31 14:54:17.725335+05:30');
INSERT INTO public.warehouse_document_items VALUES ('70513ea4-7e31-4e03-8ffe-5b285aa340d7', 'dffb5833-eae5-43b8-b693-def32a1a4fb7', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'UNIT', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "3698a6d8-d7a1-4f57-b5c1-6592efed3c66", "warehouse_order_line_no": 10}', '2026-07-31 14:54:48.34918+05:30', '2026-07-31 14:54:48.34918+05:30');
INSERT INTO public.warehouse_document_items VALUES ('90e78c8c-f31e-48d5-9390-5cb0c4a28df0', '599f9c80-db22-4fb8-87d2-68e6bdeed098', 10, 'ad4982b7-3e25-4372-bf26-66420471fa41', 'd147cb2d-e739-48cf-84ba-1288c0c9e0a1', NULL, NULL, NULL, NULL, NULL, 50.000, 50.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": true}', '2026-07-31 17:02:17.857107+05:30', '2026-07-31 17:02:17.857107+05:30');
INSERT INTO public.warehouse_document_items VALUES ('451043ab-9f06-475f-a9db-e2851d93ff14', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-08-03 14:30:57.226836+05:30', '2026-08-03 14:30:57.226836+05:30');
INSERT INTO public.warehouse_document_items VALUES ('495d7e40-43cf-40ff-a353-9b840a940ea7', '93d99075-c1d7-4033-9b12-25d6501081a7', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'PR', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-08-03 14:39:07.508427+05:30', '2026-08-03 14:39:07.508427+05:30');
INSERT INTO public.warehouse_document_items VALUES ('c10db76c-4277-4b1b-acc8-0e354a2c57d2', 'f6a6015a-498c-411e-a378-defd70827da0', 10, 'fc9f6936-d1a8-4073-9acf-b80a9ed52b09', 'fdd353cf-418c-4c11-9996-2a8e0f2e5f36', NULL, NULL, NULL, NULL, NULL, 30.000, 30.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": false, "is_batch_managed": true}', '2026-08-03 15:35:33.011613+05:30', '2026-08-03 15:35:33.011613+05:30');
INSERT INTO public.warehouse_document_items VALUES ('b88ce78c-aaff-4c26-8297-8f2dd1aaa56f', 'f8505a9f-fc84-45f8-a554-a83dcb7372d2', 10, '73105cfe-3d2e-4c6f-9adb-1dbbe070de28', NULL, NULL, NULL, NULL, 13, NULL, 10.000, 10.000, 0.000, 'PC', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'OPEN', '{"warehouse_order_item_id": "9f4667b9-f0bc-4a7e-bf21-78b8b6d5a39e", "warehouse_order_line_no": 10}', '2026-08-03 17:15:39.071387+05:30', '2026-08-03 17:15:39.071387+05:30');
INSERT INTO public.warehouse_document_items VALUES ('d0e48370-8469-4a69-a9de-5a67182e0901', 'cb240618-3b14-4d97-a83a-8e4048606b7e', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', NULL, 13, NULL, 10.000, 10.000, 10.000, 'PR', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'COMPLETED', '{"warehouse_order_item_id": "648fb9c6-db2e-4009-80ea-5c6241d43916", "warehouse_order_line_no": 10}', '2026-08-03 17:16:41.053013+05:30', '2026-08-03 17:17:05.517569+05:30');
INSERT INTO public.warehouse_document_items VALUES ('fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', '1358d762-5cc5-4984-a904-5c5d03324361', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'BOX', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-08-04 12:36:01.466583+05:30', '2026-08-04 12:36:01.466583+05:30');
INSERT INTO public.warehouse_document_items VALUES ('d804e408-5e65-4ce4-b9eb-ce5926f20c6d', '97942ae0-80a7-4613-a32b-e0ae74213432', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', '8d1d9535-af32-4ea5-b758-e1ab88c50559', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', NULL, NULL, 10.000, 10.000, 1.000, 'BOX', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', NULL, 'IN_PROGRESS', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-08-03 14:20:24.55306+05:30', '2026-08-04 18:47:36.629278+05:30');
INSERT INTO public.warehouse_document_items VALUES ('c63df076-eb0f-4700-a831-1d5b24da9aa7', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, NULL, NULL, NULL, NULL, 10.000, 10.000, 0.000, 'UNIT', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'OPEN', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": true, "is_batch_managed": false}', '2026-08-05 14:28:25.524546+05:30', '2026-08-05 14:28:25.524546+05:30');
INSERT INTO public.warehouse_document_items VALUES ('6aaf9fc3-712f-4dca-b1e5-36340f72fb38', 'a49344bd-8d02-449d-ac99-7ef5484d94ce', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 13, NULL, 10000.000, 10000.000, 9971.000, 'PR', '57f73a0f-6bc8-4315-a74b-eaaa4fde9c09', '10', NULL, 'IN_PROGRESS', '{"warehouse_reservation_item_id": "7631af86-9125-472f-93c1-e85b69a06980", "warehouse_reservation_line_no": 10}', '2026-08-05 16:10:23.625315+05:30', '2026-08-05 16:10:42.842585+05:30');
INSERT INTO public.warehouse_document_items VALUES ('e1b6e19b-f0ce-4ab7-b1eb-3db156bceb63', '512145ed-c76e-44b5-8706-5cd3e7d58c60', 10, '6c8965d3-df4c-4e32-867b-b2b3472150fd', '205b64cd-7d2b-4347-94eb-9cc35cbe3758', NULL, NULL, '2c9baf33-5443-424a-9c30-b52c7fd78da1', NULL, NULL, 10.000, 10.000, 5.000, 'EA', 'dd6ad59b-b747-43aa-adc5-5f97bd0d8787', '10', 'ok', 'IN_PROGRESS', '{"source": "goods_receipt_popup", "po_item_id": null, "is_serial_managed": false, "is_batch_managed": true}', '2026-08-05 15:16:16.275504+05:30', '2026-08-05 18:38:57.050187+05:30');


--
-- Data for Name: warehouse_documents; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_documents VALUES ('88fab785-6f1f-4578-9eca-984e3d99d297', 'SLT-20260721070508019916', 'STORAGE_LOCATION_TRANSFER', 'OPEN', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'INTERNAL', NULL, '2026-07-21', '2026-07-21', NULL, 4, NULL, NULL, '{"operation": "storage_location_to_storage_location_transfer", "source_storage_location_code": "SL-BULK", "source_storage_location_name": "Bulk Storage", "destination_storage_location_code": "SL-PICK", "destination_storage_location_name": "Picking Zone", "destination_warehouse_code": "WH-MAIN", "destination_warehouse_name": "Main Distribution Center"}', '2026-07-21 12:35:08.009112+05:30', '2026-07-21 12:35:08.009112+05:30');
INSERT INTO public.warehouse_documents VALUES ('43d50c30-05d5-4810-91e6-69c202d73de0', 'SLT-20260721070920971860', 'STORAGE_LOCATION_TRANSFER', 'OPEN', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'INTERNAL', NULL, '2026-07-21', '2026-07-21', NULL, 4, NULL, NULL, '{"operation": "storage_location_to_storage_location_transfer", "source_storage_location_code": "SL-BULK", "source_storage_location_name": "Bulk Storage", "destination_storage_location_code": "SL-PICK", "destination_storage_location_name": "Picking Zone", "destination_warehouse_code": "WH-MAIN", "destination_warehouse_name": "Main Distribution Center"}', '2026-07-21 12:39:20.966636+05:30', '2026-07-21 12:39:20.966636+05:30');
INSERT INTO public.warehouse_documents VALUES ('b4f3444a-20f6-45f2-a59d-1c6aecbfd5de', 'WMSD-ISS-0001', 'ISSUE_ORDER', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '90021', '2026-07-21', '2026-07-21', NULL, 4, NULL, 'Issued from warehouse order 90021', '{"source": "warehouse_order", "warehouse_order_id": "82df93ff-2863-4159-8890-e1ada72a065b", "warehouse_order_number": "90021"}', '2026-07-21 14:41:16.216429+05:30', '2026-07-21 16:25:49.274329+05:30');
INSERT INTO public.warehouse_documents VALUES ('b2d955f0-d368-4317-bd25-9adecdb7fd0c', 'WMSD-ISR-0001', 'ISSUE_RESERVATION', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-RES-0001', '2026-07-21', '2026-07-21', NULL, 4, NULL, 'Issued from warehouse reservation WMSD-RES-0001', '{"source": "warehouse_reservation", "warehouse_reservation_id": "d863ccd8-be29-4b3c-8f3c-1b0dadbd0f35", "warehouse_reservation_number": "WMSD-RES-0001"}', '2026-07-21 16:28:55.577483+05:30', '2026-07-21 16:34:23.850727+05:30');
INSERT INTO public.warehouse_documents VALUES ('4d3f26a4-1749-4b23-a0eb-20c31a046d18', 'GR-29', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', NULL, '2026-07-22', '2026-07-22', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-22 12:01:59.3298+05:30', '2026-07-22 12:01:59.3298+05:30');
INSERT INTO public.warehouse_documents VALUES ('d979016c-4f44-4d53-ad35-f3dff8c81b6c', 'OLL', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'OK', '2026-07-22', '2026-07-22', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, 'OK', '{"source": "goods_receipt_popup"}', '2026-07-22 12:13:22.722652+05:30', '2026-07-22 12:13:22.722652+05:30');
INSERT INTO public.warehouse_documents VALUES ('505a2210-977a-491f-806f-ddf270f70988', 'SSJS', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'SJS', '2026-07-22', '2026-07-22', '52fd9f7d-487f-4873-90de-aed677aff823', 4, NULL, 'SJJS', '{"source": "goods_receipt_popup"}', '2026-07-22 12:19:06.675397+05:30', '2026-07-22 12:19:06.675397+05:30');
INSERT INTO public.warehouse_documents VALUES ('c2b5fea2-44de-489b-8605-1fb5126080fb', 'GR-02002', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ISKK', '2026-07-22', '2026-07-22', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, 'SDHD', '{"source": "goods_receipt_popup"}', '2026-07-22 12:22:00.879164+05:30', '2026-07-22 12:22:00.879164+05:30');
INSERT INTO public.warehouse_documents VALUES ('40bd4e69-9507-4a62-ba71-9dd400954c6b', 'JB-99292', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'DNJD', '2026-07-22', '2026-07-22', '16fb0f77-89d5-4411-9a84-221ff32b4531', 4, NULL, 'JJFB', '{"source": "goods_receipt_popup"}', '2026-07-22 12:27:19.348312+05:30', '2026-07-22 12:27:19.348312+05:30');
INSERT INTO public.warehouse_documents VALUES ('e5350938-3537-48dd-916b-dd2dfa795fb5', 'GR1710', 'GOODS_RECEIPT', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '100202', '2026-07-22', '2026-07-22', '52fd9f7d-487f-4873-90de-aed677aff823', 4, NULL, 'WVHGGDHDH', '{"source": "goods_receipt_popup"}', '2026-07-22 12:32:56.196726+05:30', '2026-07-22 12:44:56.374335+05:30');
INSERT INTO public.warehouse_documents VALUES ('8f6ee81a-6600-44e4-a593-66ece424e6d3', 'GR-100', 'GOODS_RECEIPT', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', NULL, '2026-07-22', '2026-07-22', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-22 13:03:12.575706+05:30', '2026-07-22 13:06:29.27972+05:30');
INSERT INTO public.warehouse_documents VALUES ('2fb544a2-2e9f-4185-93b4-74041031f483', 'SLT-20260723092226404727', 'STORAGE_LOCATION_TRANSFER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'INTERNAL', NULL, '2026-07-23', '2026-07-23', NULL, 4, NULL, NULL, '{"operation": "storage_location_to_storage_location_transfer", "source_storage_location_code": "SL-COLD", "source_storage_location_name": "Cold Storage", "destination_storage_location_code": "WWIL-2333", "destination_storage_location_name": "WIND", "destination_warehouse_code": "WH-COLD", "destination_warehouse_name": "Cold Storage Facility"}', '2026-07-23 14:52:26.395077+05:30', '2026-07-23 14:52:26.395077+05:30');
INSERT INTO public.warehouse_documents VALUES ('6587c3b5-54b5-4c86-bd75-71483dca7236', 'WMSD-ISS-0002', 'ISSUE_ORDER', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '1707', '2026-07-23', '2026-07-23', NULL, 4, NULL, 'Issued from warehouse order 1707', '{"source": "warehouse_order", "warehouse_order_id": "046ee4b4-193b-4113-b507-55b759e7e1aa", "warehouse_order_number": "1707"}', '2026-07-23 14:54:47.329369+05:30', '2026-07-23 14:56:19.234601+05:30');
INSERT INTO public.warehouse_documents VALUES ('a834c557-d18c-4d0a-9ec9-95353e1d4084', 'SAP1784869388', 'GOODS_RECEIPT', 'OPEN', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'MANUAL', 'PO-SAP-TEST', '2026-07-24', '2026-07-24', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Integration test for SAP ERP Goods Receipt', '{"source": "goods_receipt_popup"}', '2026-07-24 10:33:08.83673+05:30', '2026-07-24 10:33:08.83673+05:30');
INSERT INTO public.warehouse_documents VALUES ('a513150f-9be5-4395-b536-13fb6b375d83', 'SAP-GR-1003', 'GOODS_RECEIPT', 'OPEN', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'MANUAL', 'PO-994403', '2026-07-24', '2026-07-24', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Multi-item demo receipt', '{"source": "goods_receipt_popup"}', '2026-07-24 17:07:23.599252+05:30', '2026-07-24 17:07:23.599252+05:30');
INSERT INTO public.warehouse_documents VALUES ('e30cea51-a3a5-4a1a-b2c2-7f2b1558a02e', '5000009999', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '4500001234', '2026-07-27', '2026-07-27', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-27 16:45:53.907716+05:30', '2026-07-27 16:45:53.907716+05:30');
INSERT INTO public.warehouse_documents VALUES ('3c94cfac-71f1-4c36-8c86-a76105676d49', '5000008888', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '4500008888', '2026-07-27', '2026-07-27', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Inbound Goods Receipt from SAP S/4HANA', '{"source": "goods_receipt_popup"}', '2026-07-27 17:01:43.54838+05:30', '2026-07-27 17:01:43.54838+05:30');
INSERT INTO public.warehouse_documents VALUES ('51d88b70-47b1-4ebc-be04-0224df750a93', '5000001001', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '4500001001', '2026-07-27', '2026-07-27', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Standard PO Receipt', '{"source": "goods_receipt_popup"}', '2026-07-27 17:03:06.505138+05:30', '2026-07-27 17:03:06.505138+05:30');
INSERT INTO public.warehouse_documents VALUES ('916059df-cf56-44c2-acbd-f2381bb66f58', '5000001002', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '4500001002', '2026-07-27', '2026-07-27', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Multi-Line Inbound Shipment', '{"source": "goods_receipt_popup"}', '2026-07-27 17:03:06.534825+05:30', '2026-07-27 17:03:06.534825+05:30');
INSERT INTO public.warehouse_documents VALUES ('98e0818d-dcf1-4371-b6bf-af35b83f4a6b', '5000001003', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '4500001003', '2026-07-27', '2026-07-27', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Batch Chemical Inbound', '{"source": "goods_receipt_popup"}', '2026-07-27 17:04:17.465577+05:30', '2026-07-27 17:04:17.465577+05:30');
INSERT INTO public.warehouse_documents VALUES ('a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '5000001004', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '4500001004', '2026-07-27', '2026-07-27', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'Bulk Pallet Receipt', '{"source": "goods_receipt_popup"}', '2026-07-27 17:18:00.604465+05:30', '2026-07-27 17:18:00.604465+05:30');
INSERT INTO public.warehouse_documents VALUES ('6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', 'GR-20260717041428419549', 'GOODS_RECEIPT', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'PO', '2026-07-17', '2026-07-17', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 1, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-17 09:44:28.417982+05:30', '2026-07-27 18:31:04.075907+05:30');
INSERT INTO public.warehouse_documents VALUES ('58fe0aa5-4f78-46c0-86b8-c0fb6b34b846', 'GRN0002112', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ok', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-28 08:25:15.778815+05:30', '2026-07-28 08:25:15.778815+05:30');
INSERT INTO public.warehouse_documents VALUES ('b8535b14-f3c5-4aee-925c-35ca9b9505d0', 'GRN1000334', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ok', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-28 11:01:59.791356+05:30', '2026-07-28 11:01:59.791356+05:30');
INSERT INTO public.warehouse_documents VALUES ('1910f1d3-7eac-43fb-81fa-7371f21860ce', 'FK1002', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'REF', '2026-07-28', '2026-07-28', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, 'REMA', '{"source": "goods_receipt_popup"}', '2026-07-28 11:04:19.405883+05:30', '2026-07-28 11:04:19.405883+05:30');
INSERT INTO public.warehouse_documents VALUES ('0fb680b4-569c-4188-90fa-dd70883f56b1', 'FK121312', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '10', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, '10', '{"source": "goods_receipt_popup"}', '2026-07-28 11:09:00.704118+05:30', '2026-07-28 11:09:00.704118+05:30');
INSERT INTO public.warehouse_documents VALUES ('fa629c98-7cd4-41cd-8415-7b8a68bab45c', 'FK12233211', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '10', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, '10', '{"source": "goods_receipt_popup"}', '2026-07-28 11:13:57.08775+05:30', '2026-07-28 11:13:57.08775+05:30');
INSERT INTO public.warehouse_documents VALUES ('283c721e-80e7-45aa-bc84-af0d11bdb9a0', 'GRN', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '1223', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, '1122', '{"source": "goods_receipt_popup"}', '2026-07-28 11:25:38.539503+05:30', '2026-07-28 11:25:38.539503+05:30');
INSERT INTO public.warehouse_documents VALUES ('a02191b4-3d1d-4323-940b-d61438d6d355', 'G002', 'GOODS_RECEIPT', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '10', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, '20', '{"source": "goods_receipt_popup"}', '2026-07-28 12:40:53.982794+05:30', '2026-07-31 04:57:58.782537+05:30');
INSERT INTO public.warehouse_documents VALUES ('5cd72485-64ea-4b8d-b901-83ee3eef2906', 'GRN100111', 'GOODS_RECEIPT', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ok', '2026-07-28', '2026-07-28', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-28 11:39:01.050589+05:30', '2026-07-31 10:25:34.786153+05:30');
INSERT INTO public.warehouse_documents VALUES ('ef463ab4-e918-416a-8c91-c4b0a6e2a506', 'GR-20260803090057245557', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ok', '2026-08-03', '2026-08-03', '16fb0f77-89d5-4411-9a84-221ff32b4531', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-08-03 14:30:57.226836+05:30', '2026-08-03 14:30:57.226836+05:30');
INSERT INTO public.warehouse_documents VALUES ('93d99075-c1d7-4033-9b12-25d6501081a7', 'GRSHU', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'REF', '2026-08-03', '2026-08-03', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'REF', '{"source": "goods_receipt_popup"}', '2026-08-03 14:39:07.508427+05:30', '2026-08-03 14:39:07.508427+05:30');
INSERT INTO public.warehouse_documents VALUES ('d998f3ad-a274-461d-aee8-e34f5503e93e', 'WMSD-ISS-0003', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ORD1002', '2026-07-28', '2026-07-28', NULL, 4, NULL, 'Issued from warehouse order ORD1002', '{"source": "warehouse_order", "warehouse_order_id": "2fb47800-030c-46b5-bc7d-52a68c820fc3", "warehouse_order_number": "ORD1002"}', '2026-07-28 13:12:37.490361+05:30', '2026-07-28 13:12:37.490361+05:30');
INSERT INTO public.warehouse_documents VALUES ('51e609e0-c1ed-4ee8-8a39-d07362a3d075', 'GR-11002', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'RR', '2026-07-30', '2026-07-30', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'R', '{"source": "goods_receipt_popup"}', '2026-07-30 18:20:08.165243+05:30', '2026-07-30 18:20:08.165243+05:30');
INSERT INTO public.warehouse_documents VALUES ('f4e5f9de-9123-4976-b91f-1e81b39fcd9a', 'GR-99', 'GOODS_RECEIPT', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', NULL, '2026-07-30', '2026-07-30', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-30 18:20:57.36292+05:30', '2026-07-30 18:22:21.151593+05:30');
INSERT INTO public.warehouse_documents VALUES ('08fa690e-5862-4dfa-a8e6-54352792b488', 'WMSD-ISS-0004', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0001', '2026-07-30', '2026-07-30', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0001', '{"source": "warehouse_order", "warehouse_order_id": "914f16c5-e02d-4774-9cca-2f0a01eea354", "warehouse_order_number": "WMSD-ORD-0001"}', '2026-07-30 18:24:13.15458+05:30', '2026-07-30 18:24:13.15458+05:30');
INSERT INTO public.warehouse_documents VALUES ('9424679c-44ff-474e-ae47-42a245a31daf', 'WMSD-ISS-0005', 'ISSUE_ORDER', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0002', '2026-07-30', '2026-07-30', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0002', '{"source": "warehouse_order", "warehouse_order_id": "8331a49b-9af5-4a50-bd58-11624166a608", "warehouse_order_number": "WMSD-ORD-0002"}', '2026-07-30 18:26:24.529267+05:30', '2026-07-30 18:29:17.842199+05:30');
INSERT INTO public.warehouse_documents VALUES ('0d80a1a9-084f-4818-873a-e011d5c78817', 'WMSD-ISS-0006', 'ISSUE_ORDER', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0003', '2026-07-30', '2026-07-30', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0003', '{"source": "warehouse_order", "warehouse_order_id": "6866a99b-00d8-429f-b9f5-8624f25dd74e", "warehouse_order_number": "WMSD-ORD-0003"}', '2026-07-30 18:30:20.516143+05:30', '2026-07-30 18:32:44.170186+05:30');
INSERT INTO public.warehouse_documents VALUES ('a0d8412d-8029-45d0-b50d-04e34e815cb6', 'WMSD-ISR-0003', 'ISSUE_RESERVATION', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-RES-0003', '2026-07-30', '2026-07-30', NULL, 4, NULL, 'Issued from warehouse reservation WMSD-RES-0003', '{"source": "warehouse_reservation", "warehouse_reservation_id": "1c9d5bc6-5b89-49a5-bb4a-821ce264e9c4", "warehouse_reservation_number": "WMSD-RES-0003"}', '2026-07-30 18:34:44.023063+05:30', '2026-07-30 18:34:44.023063+05:30');
INSERT INTO public.warehouse_documents VALUES ('dc959d2c-f573-43d6-91a2-513dd84aa676', 'WMSD-ISS-0007', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0004', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0004', '{"source": "warehouse_order", "warehouse_order_id": "c1cf9375-2125-46ee-a214-de1d4fc2c184", "warehouse_order_number": "WMSD-ORD-0004"}', '2026-07-31 02:21:25.420517+05:30', '2026-07-31 02:21:25.420517+05:30');
INSERT INTO public.warehouse_documents VALUES ('fe1e461b-69ec-4009-b5f7-01237f326095', 'WMSD-ISR-0002', 'ISSUE_RESERVATION', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-RES-0002', '2026-07-30', '2026-07-30', NULL, 4, NULL, 'Issued from warehouse reservation WMSD-RES-0002', '{"source": "warehouse_reservation", "warehouse_reservation_id": "b6c9a211-3f1c-41ac-85cc-05108a5e5eaa", "warehouse_reservation_number": "WMSD-RES-0002"}', '2026-07-30 18:33:30.935791+05:30', '2026-07-31 02:57:48.584677+05:30');
INSERT INTO public.warehouse_documents VALUES ('1272bd20-06b3-457f-b3f0-59617a59fd63', 'GR1012222', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ok', '2026-07-30', '2026-07-30', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-31 03:36:46.057371+05:30', '2026-07-31 03:36:46.057371+05:30');
INSERT INTO public.warehouse_documents VALUES ('8180bb1b-7c31-4b93-9c25-71551e644cd7', 'GR -20', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ok', '2026-07-30', '2026-07-30', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-31 03:50:05.463498+05:30', '2026-07-31 03:50:05.463498+05:30');
INSERT INTO public.warehouse_documents VALUES ('5a389c74-deec-48c5-a459-851afd4ff717', 'GE11001', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'k', '2026-07-30', '2026-07-30', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'ok', '{"source": "goods_receipt_popup"}', '2026-07-31 03:53:23.216907+05:30', '2026-07-31 03:53:23.216907+05:30');
INSERT INTO public.warehouse_documents VALUES ('45179ffb-ddf9-4c73-b870-2e11523ea40a', 'GR14002', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', NULL, '2026-07-30', '2026-07-30', '52fd9f7d-487f-4873-90de-aed677aff823', 4, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-31 03:57:17.435322+05:30', '2026-07-31 03:57:17.435322+05:30');
INSERT INTO public.warehouse_documents VALUES ('54b127dc-b0df-4dcd-92cd-3884c646798e', 'WMSD-ISS-0008', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0005', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0005', '{"source": "warehouse_order", "warehouse_order_id": "4b45f85a-b944-4c64-b01f-8c363cf9d4c8", "warehouse_order_number": "WMSD-ORD-0005"}', '2026-07-31 04:47:55.344685+05:30', '2026-07-31 04:47:55.344685+05:30');
INSERT INTO public.warehouse_documents VALUES ('8a6a5bb4-9839-49b3-b824-86e1e5883cde', 'WMSD-ISS-0009', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0007', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0007', '{"source": "warehouse_order", "warehouse_order_id": "3d4172d7-f225-4094-b649-fa36212ace63", "warehouse_order_number": "WMSD-ORD-0007"}', '2026-07-31 10:17:39.445686+05:30', '2026-07-31 10:17:39.445686+05:30');
INSERT INTO public.warehouse_documents VALUES ('d8bd40ca-ec4e-484e-a358-ab49f5778525', 'WMSD-ISS-0010', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0006', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0006', '{"source": "warehouse_order", "warehouse_order_id": "4fbc8f2c-13cc-46b0-bf4b-73218cbc9787", "warehouse_order_number": "WMSD-ORD-0006"}', '2026-07-31 10:17:57.741878+05:30', '2026-07-31 10:17:57.741878+05:30');
INSERT INTO public.warehouse_documents VALUES ('dc84c060-2232-459a-879a-4ea404f8809f', 'WMSD-ISR-0004', 'ISSUE_RESERVATION', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-RES-0004', '2026-07-31', '2026-07-31', NULL, 1, NULL, 'Test res issue', '{"source": "warehouse_reservation", "warehouse_reservation_id": "6469cd5a-eaa4-4ef1-959d-43c39866134a", "warehouse_reservation_number": "WMSD-RES-0004"}', '2026-07-31 10:20:24.40136+05:30', '2026-07-31 10:20:24.40136+05:30');
INSERT INTO public.warehouse_documents VALUES ('e80baa19-e1a2-44e4-a7cd-02c829695497', 'GR-24', 'GOODS_RECEIPT', 'OPEN', 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'MANUAL', NULL, '2026-07-31', '2026-07-31', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-31 13:50:47.981497+05:30', '2026-07-31 13:50:47.981497+05:30');
INSERT INTO public.warehouse_documents VALUES ('92912368-55e8-4daf-b209-c2ad0e4bdff8', 'GR-20260731082337137661', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', NULL, '2026-07-31', '2026-07-31', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, NULL, '{"source": "goods_receipt_popup"}', '2026-07-31 13:53:37.131551+05:30', '2026-07-31 13:53:37.131551+05:30');
INSERT INTO public.warehouse_documents VALUES ('3569cc9e-dd5a-4685-9a55-e6fcf9f06068', 'WMSD-ISS-0011', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0009', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0009', '{"source": "warehouse_order", "warehouse_order_id": "101c403d-fe55-48e2-8104-842acc8ecc81", "warehouse_order_number": "WMSD-ORD-0009"}', '2026-07-31 13:57:32.391838+05:30', '2026-07-31 13:57:32.391838+05:30');
INSERT INTO public.warehouse_documents VALUES ('ce34379b-c2d9-4497-b12d-025b8c4bf823', 'WMSD-ISS-0012', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0010', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0010', '{"source": "warehouse_order", "warehouse_order_id": "ae8a9567-1906-4487-8988-26d42d962828", "warehouse_order_number": "WMSD-ORD-0010"}', '2026-07-31 14:54:17.725335+05:30', '2026-07-31 14:54:17.725335+05:30');
INSERT INTO public.warehouse_documents VALUES ('dffb5833-eae5-43b8-b693-def32a1a4fb7', 'WMSD-ISS-0013', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0011', '2026-07-31', '2026-07-31', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0011', '{"source": "warehouse_order", "warehouse_order_id": "18e8dc2f-09fc-485e-ae3d-3592ea8b2780", "warehouse_order_number": "WMSD-ORD-0011"}', '2026-07-31 14:54:48.34918+05:30', '2026-07-31 14:54:48.34918+05:30');
INSERT INTO public.warehouse_documents VALUES ('599f9c80-db22-4fb8-87d2-68e6bdeed098', 'GRN18282383', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'TIMAD', '2026-07-31', '2026-07-31', '82472996-22fa-4627-bde4-c00984c608b7', 1, NULL, 'Timad', '{"source": "goods_receipt_popup"}', '2026-07-31 17:02:17.857107+05:30', '2026-07-31 17:02:17.857107+05:30');
INSERT INTO public.warehouse_documents VALUES ('f6a6015a-498c-411e-a378-defd70827da0', 'GR-50032', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'REF', '2026-08-03', '2026-08-03', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'REF', '{"source": "goods_receipt_popup"}', '2026-08-03 15:35:33.011613+05:30', '2026-08-03 15:35:33.011613+05:30');
INSERT INTO public.warehouse_documents VALUES ('f8505a9f-fc84-45f8-a554-a83dcb7372d2', 'WMSD-ISS-0014', 'ISSUE_ORDER', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0012', '2026-08-03', '2026-08-03', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0012', '{"source": "warehouse_order", "warehouse_order_id": "efaa770f-6f08-4f48-8f59-dcc579013e69", "warehouse_order_number": "WMSD-ORD-0012"}', '2026-08-03 17:15:39.071387+05:30', '2026-08-03 17:15:39.071387+05:30');
INSERT INTO public.warehouse_documents VALUES ('cb240618-3b14-4d97-a83a-8e4048606b7e', 'WMSD-ISS-0015', 'ISSUE_ORDER', 'COMPLETED', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-ORD-0013', '2026-08-03', '2026-08-03', NULL, 4, NULL, 'Issued from warehouse order WMSD-ORD-0013', '{"source": "warehouse_order", "warehouse_order_id": "d41a2cd9-0937-4f6f-9b6c-529a198b7edb", "warehouse_order_number": "WMSD-ORD-0013"}', '2026-08-03 17:16:41.053013+05:30', '2026-08-03 17:17:05.517569+05:30');
INSERT INTO public.warehouse_documents VALUES ('1358d762-5cc5-4984-a904-5c5d03324361', 'GR-103', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'ASDFGH', '2026-08-04', '2026-08-04', 'b08007ec-2d37-4d23-830f-41f7fd8e765e', 4, NULL, 'SDFGHJ', '{"source": "goods_receipt_popup"}', '2026-08-04 12:36:01.466583+05:30', '2026-08-04 12:36:01.466583+05:30');
INSERT INTO public.warehouse_documents VALUES ('97942ae0-80a7-4613-a32b-e0ae74213432', 'GR-102', 'GOODS_RECEIPT', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'SD', '2026-08-03', '2026-08-03', '16fb0f77-89d5-4411-9a84-221ff32b4531', 4, NULL, '45', '{"source": "goods_receipt_popup"}', '2026-08-03 14:20:24.55306+05:30', '2026-08-04 18:47:36.629278+05:30');
INSERT INTO public.warehouse_documents VALUES ('c5e71e2f-63bd-4157-8012-b934326fa7f7', 'GRN-123321', 'GOODS_RECEIPT', 'OPEN', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'REF', '2026-08-05', '2026-08-05', '16fb0f77-89d5-4411-9a84-221ff32b4531', 4, NULL, 'REF', '{"source": "goods_receipt_popup"}', '2026-08-05 14:28:25.524546+05:30', '2026-08-05 14:28:25.524546+05:30');
INSERT INTO public.warehouse_documents VALUES ('a49344bd-8d02-449d-ac99-7ef5484d94ce', 'WMSD-ISR-0005', 'ISSUE_RESERVATION', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', 'WMSD-RES-0005', '2026-08-05', '2026-08-05', NULL, 4, NULL, 'Issued from warehouse reservation WMSD-RES-0005', '{"source": "warehouse_reservation", "warehouse_reservation_id": "47379cae-c904-4ad3-b226-8a4d6f9c48f5", "warehouse_reservation_number": "WMSD-RES-0005"}', '2026-08-05 16:10:23.625315+05:30', '2026-08-05 16:10:38.980881+05:30');
INSERT INTO public.warehouse_documents VALUES ('512145ed-c76e-44b5-8706-5cd3e7d58c60', 'GR2030', 'GOODS_RECEIPT', 'IN_PROGRESS', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'MANUAL', '000999', '2026-08-05', '2026-08-05', '82472996-22fa-4627-bde4-c00984c608b7', 4, NULL, 'OK', '{"source": "goods_receipt_popup"}', '2026-08-05 15:16:16.275504+05:30', '2026-08-05 18:38:57.050187+05:30');


--
-- Data for Name: warehouse_drafts; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_drafts VALUES ('f0dc93c5-5b6e-4a0f-a964-6674b7401a72', 'PUTAWAY', 'PROCESS_SAVED', 'GR-24', 'MAT-001', NULL, NULL, 200.000, NULL, 'BIN-A1-1-01', NULL, NULL, 4, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'Material scanned', '2026-07-31 13:51:44.815406+05:30', '2026-07-31 13:51:44.815406+05:30');
INSERT INTO public.warehouse_drafts VALUES ('09b02fbd-ba4f-424a-8c2c-e32d4796695c', 'PUTAWAY', 'PROCESS_SAVED', 'G002', 'MAT-CB-10', NULL, NULL, 3.000, NULL, 'BIN-1112211', NULL, NULL, 1, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Ready to confirm', '2026-07-31 17:07:36.926403+05:30', '2026-07-31 17:07:36.926403+05:30');
INSERT INTO public.warehouse_drafts VALUES ('dbbd58eb-9608-46a5-8dc8-51325fea077a', 'PUTAWAY', 'PROCESS_SAVED', 'GR-24', 'MAT-001', NULL, NULL, 10.000, NULL, NULL, NULL, NULL, 1, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'Material scanned', '2026-07-31 17:12:08.193943+05:30', '2026-07-31 17:12:08.193943+05:30');
INSERT INTO public.warehouse_drafts VALUES ('c1a05b6b-6b15-4fd0-87bb-08db2fd6e092', 'PUTAWAY', 'PROCESS_SAVED', 'GR-20260731082337137661', 'MAT-001', NULL, NULL, 40.000, NULL, 'BIN-A1-1-01', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Ready to confirm', '2026-07-31 13:56:35.676602+05:30', '2026-07-31 17:43:55.916753+05:30');
INSERT INTO public.warehouse_drafts VALUES ('25f2c973-69e0-4ee3-b927-8027b458895c', 'PUTAWAY', 'PROCESS_SAVED', 'GR-20260717041428419549', 'MAT-CB-10', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Material scanned', '2026-07-27 18:33:27.478757+05:30', '2026-07-27 18:33:27.478757+05:30');
INSERT INTO public.warehouse_drafts VALUES ('55082b2b-7d59-423c-b7e5-0ce7d390e429', 'PUTAWAY', 'PROCESS_SAVED', '5000001004', 'MAT-CB-10', NULL, NULL, 1.000, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Ready to confirm', '2026-07-27 18:25:11.752585+05:30', '2026-07-27 18:56:09.895871+05:30');
INSERT INTO public.warehouse_drafts VALUES ('303ce9e4-e727-4c57-83e6-8ef82e38d9d6', 'PUTAWAY', 'PROCESS_SAVED', 'GR-102', 'SERIAL NO SN-GRSHU10-010', NULL, NULL, 9.000, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Destination bin scanned', '2026-08-04 18:49:34.054059+05:30', '2026-08-04 18:49:34.054059+05:30');
INSERT INTO public.warehouse_drafts VALUES ('a8748a93-b7fe-48a8-ac2a-004c99acba8f', 'PUTAWAY', 'PROCESS_SAVED', 'GR-100', 'MAT-CB-10', NULL, NULL, 1.000, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Ready to confirm', '2026-07-27 16:04:32.728031+05:30', '2026-07-31 04:35:40.666353+05:30');
INSERT INTO public.warehouse_drafts VALUES ('5907b323-a676-472e-9e15-29858a30a3e7', 'PUTAWAY', 'PROCESS_SAVED', 'JB-99292', 'MAT-CB-10', NULL, NULL, 1.000, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Destination bin scanned', '2026-07-27 16:14:59.907886+05:30', '2026-07-31 04:58:55.934563+05:30');
INSERT INTO public.warehouse_drafts VALUES ('e06241c6-ccd5-4d3c-aa06-684d6475383c', 'PUTAWAY', 'PROCESS_SAVED', 'G002', 'MAT-CB-10', NULL, NULL, 3.000, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Destination bin scanned', '2026-07-31 05:00:33.879425+05:30', '2026-07-31 05:00:33.879425+05:30');
INSERT INTO public.warehouse_drafts VALUES ('25d34c14-4856-458c-ba73-0e3037e84004', 'PUTAWAY', 'PROCESS_SAVED', 'SAP-GR-1003', 'MAT-001', NULL, NULL, 200.000, NULL, NULL, NULL, NULL, 4, '150d97b4-87e8-4f4d-bb26-75cb589881e6', 'Material scanned', '2026-07-31 05:01:04.562935+05:30', '2026-07-31 05:01:04.562935+05:30');
INSERT INTO public.warehouse_drafts VALUES ('d1df8d8f-ccaa-4759-8e11-01f0db7c6a80', 'PUTAWAY', 'PROCESS_SAVED', 'GR-99', 'MAT-002', NULL, NULL, NULL, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Ready to confirm', '2026-07-31 04:26:57.245055+05:30', '2026-07-31 10:34:16.94072+05:30');
INSERT INTO public.warehouse_drafts VALUES ('eb308f31-4fc6-46ee-b9bb-8a8b0298cdab', 'PUTAWAY', 'PROCESS_SAVED', 'GR-100', 'MAT-CB-10', NULL, NULL, 3.000, NULL, 'BIN-1112211', NULL, NULL, 1, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Ready to confirm', '2026-07-31 12:30:05.679699+05:30', '2026-07-31 12:30:05.679699+05:30');
INSERT INTO public.warehouse_drafts VALUES ('c88a3410-2e84-41ed-89c7-545b04ba2354', 'PUTAWAY', 'PROCESS_SAVED', 'GRN-123321', 'MAT-GLOVES-L', NULL, NULL, 10.000, NULL, 'BIN-1112211', NULL, NULL, 4, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'Destination bin scanned', '2026-08-05 14:30:24.497982+05:30', '2026-08-05 14:37:27.592518+05:30');


--
-- Data for Name: warehouse_label_events; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_label_events VALUES ('bb9c32df-9431-4e06-a417-26d4c2807fac', '5446b8af-0d2a-4b10-8a4d-a631e5c8d322', 'LBL-20260720084315522085', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260720084315522085', 'MAT-CB-10', '{"document_no": "GR-20260717041428419549", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": null, "su_no": null, "quantity": "10", "uom": "EA"}', '2026-07-20 14:13:15.494551+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('89618e9f-5eb9-43d8-8bb7-4bdc0a94d1c7', 'c58be4f4-4fd4-4b51-a3f6-79e34c55ca86', 'LBL-20260722063215743736', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722063215743736', 'MAT-CB-10', '{"document_no": "GR-29", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": "56", "su_no": "89", "quantity": "10", "uom": "EA"}', '2026-07-22 12:02:15.722022+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b19e543b-2957-4eda-9c5f-5fe50a48925d', 'c2e34e0e-3b57-4612-9078-864d6f099152', 'LBL-20260722063232872584', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722063232872584', 'MAT-GLOVES-L', '{"document_no": "GR-29", "line_no": 20, "material_code": "MAT-GLOVES-L", "batch_code": "67", "su_no": "98", "quantity": "20", "uom": "KG"}', '2026-07-22 12:02:32.8626+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('80300543-2aa5-4a98-bb87-256fac524763', '26546757-7df1-4dff-978f-6d69c127c778', 'LBL-20260722063255819336', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722063255819336', 'MAT-LB-12V', '{"document_no": "GR-29", "line_no": 30, "material_code": "MAT-LB-12V", "batch_code": "45", "su_no": "12", "quantity": "50", "uom": "EA"}', '2026-07-22 12:02:55.809143+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('ddbf0ae2-6368-462e-bb22-7c18ca109bb7', 'fd49fa70-1709-46a3-a639-006c5433956a', 'LBL-20260722063537664138', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'OK', 'LBL-20260722063537664138', 'MAT-CB-10', '{"replaces_label_no": "LBL-20260722063215743736"}', '2026-07-22 12:05:37.645876+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('6df5da9d-9e7c-4b5f-9d74-c038f79eca7b', '84f03728-11fb-4738-9f46-74a1be609f1a', 'LBL-20260722063609089721', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'OK', 'LBL-20260722063609089721', 'MAT-GLOVES-L', '{"replaces_label_no": "LBL-20260722063232872584"}', '2026-07-22 12:06:09.078421+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('ae2fee12-2b1e-42b1-b243-44c3e4264832', '77dd4714-38ad-4e9d-bfb8-6cd98f16cacb', 'LBL-20260722063630625721', 'PRINT', 'RFID', 'QR_ONLY', 'OK', NULL, NULL, 'LBL-20260722063630625721', 'MAT-OIL-5W30', '{"document_no": "GR-20260717041428419549", "line_no": 20, "material_code": "MAT-OIL-5W30", "batch_code": "NNDJKDK", "su_no": null, "quantity": "990", "uom": "L"}', '2026-07-22 12:06:30.613372+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('945ee347-ad4f-4274-aff6-f30c08bdb60a', '3786582b-6d1a-43ae-8f9a-9f12a2d5fb7b', 'LBL-20260722063650795712', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'GDGD', 'LBL-20260722063650795712', 'MAT-CB-10', '{"replaces_label_no": "LBL-20260720084315522085"}', '2026-07-22 12:06:50.786619+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('538d3449-60ba-472c-a961-77035c1a1332', 'd9723444-b12f-431f-a11b-8cb37a5c5d78', 'LBL-20260722063710072183', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'DD', 'LBL-20260722063710072183', 'MAT-LB-12V', '{"replaces_label_no": "LBL-20260722063255819336"}', '2026-07-22 12:07:10.066583+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('e7221536-6619-4bfc-80b3-82d3c7e85f74', 'f70dde3e-ba02-4f0d-af38-7b151120fc8f', 'LBL-20260722063726044485', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'DD', 'LBL-20260722063726044485', 'MAT-CB-10', '{"replaces_label_no": "LBL-20260722063537664138"}', '2026-07-22 12:07:26.034283+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('30846550-11c8-46a2-8c13-48773da016cd', 'ba4c7bec-ee42-4b37-8d24-c9fbc3e4e885', 'LBL-20260722064020703269', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'OK', 'LBL-20260722064020703269', 'MAT-GLOVES-L', '{"replaces_label_no": "LBL-20260722063609089721"}', '2026-07-22 12:10:20.678097+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('2ac413fb-984b-4f11-ab3a-f7d5b510815c', 'b4e42132-c764-46a2-8cf0-ae73e17c61ef', 'LBL-20260722064332782248', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722064332782248', 'MAT-WRENCH-10', '{"document_no": "OLL", "line_no": 10, "material_code": "MAT-WRENCH-10", "batch_code": "190", "su_no": null, "quantity": "1000", "uom": "EA"}', '2026-07-22 12:13:32.761169+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('8bba0df7-05bd-4d8c-9f1f-0fa7bd36021b', '153c7623-c79b-4eb7-aa4e-199a5b5bc02c', 'LBL-20260722064345008943', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722064345008943', 'MAT-SB-10FT', '{"document_no": "OLL", "line_no": 20, "material_code": "MAT-SB-10FT", "batch_code": "AOOQ", "su_no": null, "quantity": "10", "uom": "PC"}', '2026-07-22 12:13:44.994573+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('4a5fc2b5-c9fa-49c5-b958-90cbefa4f6ad', 'c67662bc-2427-4224-8cc0-ef3e976959f5', 'LBL-20260722064418930427', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'OK', 'LBL-20260722064418930427', 'MAT-WRENCH-10', '{"replaces_label_no": "LBL-20260722064332782248"}', '2026-07-22 12:14:18.902932+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('7c2b3d52-4f2b-40aa-a1c8-5021a66800ee', 'c284108e-68c8-4d1a-b17e-278fdaf875c2', 'LBL-20260722064916521788', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722064916521788', 'MAT-CB-10', '{"document_no": "SSJS", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": "JDD", "su_no": null, "quantity": "1000", "uom": "EA"}', '2026-07-22 12:19:16.508984+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('dbfdc56e-4a97-4935-9b2c-d559ad7c32fb', '7fcf7fea-4a15-4b14-9282-38ba77cac4bb', 'LBL-20260722065216075722', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722065216075722', 'MAT-PALLET-WD', '{"document_no": "GR-02002", "line_no": 10, "material_code": "MAT-PALLET-WD", "batch_code": "WW", "su_no": null, "quantity": "1000", "uom": "EA"}', '2026-07-22 12:22:16.04806+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('8fe176f9-d283-4148-be47-06399aee3bd1', '3e718efa-8213-4260-9e8a-a85775b65856', 'LBL-20260722065741413602', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722065741413602', 'MAT-CB-10', '{"document_no": "JB-99292", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": "1EEE", "su_no": null, "quantity": "11000", "uom": "EA"}', '2026-07-22 12:27:41.39549+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('245d09fd-f94e-4fdf-a98b-18ab6f85cce2', '4ab1d412-8292-4750-ac5b-57e1d134cc3a', 'LBL-20260722070312982197', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722070312982197', 'MAT-GLOVES-L', '{"document_no": "GR1710", "line_no": 10, "material_code": "MAT-GLOVES-L", "batch_code": "1002", "su_no": null, "quantity": "10000", "uom": "PR"}', '2026-07-22 12:33:12.967347+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('911f5a09-fc9d-4223-be04-a1f28ab46285', '34d16b89-8fab-4992-94ec-eba1792cdd4e', 'LBL-20260722073342524513', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260722073342524513', 'MAT-CB-10', '{"document_no": "GR-100", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": "12", "su_no": "23", "quantity": "10", "uom": "EA"}', '2026-07-22 13:03:42.510731+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('c8bbad19-52e9-4c7f-9fad-5528f7cf379a', '21e7afe5-7ca3-4ebe-b523-7d08a2dc3178', 'LBL-20260723050101758461', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260723050101758461', 'MAT-LB-12V', '{"document_no": "GR-100", "line_no": 30, "material_code": "MAT-LB-12V", "batch_code": "67", "su_no": "87", "quantity": "20", "uom": "EA"}', '2026-07-23 10:31:01.742971+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('6898e35d-d444-4286-b913-5caf57760fa0', '1247d0d6-a7f3-4eaa-8c34-87dde3f3925d', 'LBL-20260727125416367927', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260727125416367927', 'MAT-CB-10', '{"document_no": "5000001004", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": null, "su_no": null, "quantity": "1200", "uom": "PC"}', '2026-07-27 18:24:16.315995+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('65e6a37c-8057-48af-983c-ad53d766ae5c', 'b56a401a-0746-4aa4-b1e6-cd046ffd6451', 'LBL-20260728065333061375', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061375', 'MAT-GLOVES-L|SN-GRN100111-10-001', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-001", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('0b0a797c-f4b3-4d56-a222-28b6329134f3', 'd714832c-f02e-4b89-b5c0-fecb5118efbc', 'LBL-20260728065333061557', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061557', 'MAT-GLOVES-L|SN-GRN100111-10-002', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-002", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('efd29c56-24d4-47d7-859b-988288c52499', 'dfc3a5a2-13d1-479b-a113-1e9db9d8cb59', 'LBL-20260728065333061644', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061644', 'MAT-GLOVES-L|SN-GRN100111-10-003', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-003", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('8aa701ed-be36-4bef-990a-793d6241679e', '4f383089-c1de-44a4-81f8-2007ad31aa72', 'LBL-20260728065333061721', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061721', 'MAT-GLOVES-L|SN-GRN100111-10-004', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-004", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('c41566c2-d560-4b3b-8166-45b30a89a539', '7e63e8f7-c768-454c-918b-2a27458a01dd', 'LBL-20260728065333061801', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061801', 'MAT-GLOVES-L|SN-GRN100111-10-005', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-005", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('db2d85c7-bcdb-4024-bb4d-67d699e3ea67', '69f527c5-ac90-47f2-9994-5b5457c69901', 'LBL-20260728065333061875', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061875', 'MAT-GLOVES-L|SN-GRN100111-10-006', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-006", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('eafc089c-b2a0-4ecf-939b-6c8925e5c323', 'dd7441fe-edf1-4931-bf63-563ade396e0b', 'LBL-20260728065333061946', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333061946', 'MAT-GLOVES-L|SN-GRN100111-10-007', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-007", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('1ac09486-1626-4284-9ce6-0e19104aab61', 'ec27a42b-3453-4667-b837-8b23832c60e2', 'LBL-20260728065333062019', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333062019', 'MAT-GLOVES-L|SN-GRN100111-10-008', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-008", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('33bcb2bd-abdc-4266-9cb8-074ca311d175', '53f9200b-498f-42ec-befc-f1cf43d91b4c', 'LBL-20260728065333062096', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333062096', 'MAT-GLOVES-L|SN-GRN100111-10-009', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-009", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('5bbb01ec-8f45-497d-ab33-e0907dcdda86', 'a2c42b54-4b8c-4975-9424-74c93bf18866', 'LBL-20260728065333062161', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065333062161', 'MAT-GLOVES-L|SN-GRN100111-10-010', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-010", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:33.045749+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('6083ebed-db97-4543-8850-4efd0ee26375', '07e1f90f-32a5-405b-9bf2-8b6e32d975c2', 'LBL-20260728065344025894', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344025894', 'MAT-GLOVES-L|SN-GRN100111-10-001', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-001", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('0a1cc6ce-43d3-4f5b-b7fc-11715f62ba0e', '15b4ac8e-93aa-4e2d-9df9-8de2b04b02ae', 'LBL-20260728065344026087', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026087', 'MAT-GLOVES-L|SN-GRN100111-10-002', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-002", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('b6c01b06-9140-4af8-9dc1-ec5d76bf60e9', 'e035e1e1-e085-4dfb-a6bc-9a7fd11a6981', 'LBL-20260728065344026170', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026170', 'MAT-GLOVES-L|SN-GRN100111-10-003', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-003", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('e8d45628-c260-4a72-85d5-8650eb5c27d5', 'a0e3baf4-e0bc-4928-aada-2bed1a25abcb', 'LBL-20260728065344026246', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026246', 'MAT-GLOVES-L|SN-GRN100111-10-004', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-004", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('370fd02c-de02-4636-9b3a-0440b5de292a', 'e14f276e-a382-48fb-94c8-0ad0e86a83e2', 'LBL-20260728065344026337', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026337', 'MAT-GLOVES-L|SN-GRN100111-10-005', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-005", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('247b8e38-3489-466b-9b1e-62859acea3d3', 'c5452147-0e59-4bc5-9234-62648431d4fd', 'LBL-20260728065344026415', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026415', 'MAT-GLOVES-L|SN-GRN100111-10-006', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-006", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('77a86972-6d13-4028-88a4-855484ccc77d', '68b65433-26e7-47ca-ba9e-cd77f56df02e', 'LBL-20260728065344026497', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026497', 'MAT-GLOVES-L|SN-GRN100111-10-007', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-007", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('5d0ae39e-8722-4717-86ee-f75a53a2f04e', 'f3022192-ebe5-46f0-82bb-97c1c86df336', 'LBL-20260728065344026587', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026587', 'MAT-GLOVES-L|SN-GRN100111-10-008', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-008", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('69d36d44-afa5-4418-b816-c56cbf16193e', 'e371643b-e46b-4080-a178-e68b960b02f8', 'LBL-20260728065344026664', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026664', 'MAT-GLOVES-L|SN-GRN100111-10-009', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-009", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('e996b432-bb08-46e1-ba5a-0336796e57ea', 'df5aa985-adb6-43a5-af1a-1353965df822', 'LBL-20260728065344026744', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065344026744', 'MAT-GLOVES-L|SN-GRN100111-10-010', '{"document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN100111-10-010", "quantity": "1", "uom": "UNIT"}', '2026-07-28 12:23:43.986883+05:30', 2);
INSERT INTO public.warehouse_label_events VALUES ('91e8e937-b9ff-45b6-a20f-368f2604ea2e', 'c6be26bf-a822-4e92-b342-8f886ae8d133', 'LBL-20260728065950127075', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728065950127075', 'MAT-CB-10', '{"document_no": "GRN", "line_no": 10, "material_code": "MAT-CB-10", "batch_code": null, "su_no": null, "quantity": "10", "uom": "EA"}', '2026-07-28 12:29:50.078869+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('76cdb4a7-641c-4802-a73c-ffa1dc7831bd', '7b6be6a8-46ab-427d-871f-a7e0e0aa84ff', 'LBL-20260728070452834714', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728070452834714', 'MAT-001', '{"document_no": "SAP-GR-1003", "line_no": 10, "material_code": "MAT-001", "batch_code": "BATCH-2026C", "su_no": "SU-009990", "quantity": "200", "uom": "UNIT"}', '2026-07-28 12:34:52.819997+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('1dc9d886-48ff-45a6-9de5-d09f8910a8b7', '7887d984-31d6-4f0d-a6e3-e1f6100b1743', 'LBL-20260728070452851457', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728070452851457', 'MAT-002', '{"document_no": "SAP-GR-1003", "line_no": 20, "material_code": "MAT-002", "batch_code": "BATCH-2026D", "su_no": "SU-009991", "quantity": "75", "uom": "UNIT"}', '2026-07-28 12:34:52.819997+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('ed94f720-2698-43b3-b569-73931da88e62', 'e0ac2b39-7b11-4ddd-93b5-5a6e4dbdea6b', 'LBL-20260728071234078818', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234078818', 'MAT-CB-10|SN-G002-10-001', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-001", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('1fa59c93-ed03-42d3-bd81-fefe9569743b', '37d49f16-059b-4033-a1a3-33c56c0bb802', 'LBL-20260728071234079276', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079276', 'MAT-CB-10|SN-G002-10-002', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-002", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('cab78384-c4a5-4b0f-81cf-507026a55a70', 'ee2846d7-a2e2-4d9a-b479-86c9fef185c9', 'LBL-20260728071234079393', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079393', 'MAT-CB-10|SN-G002-10-003', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-003", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d5e1535b-155f-4c1c-9b97-1774b3112225', 'eaf49fb5-b877-4b59-bd12-343b5a1f6fac', 'LBL-20260728071234079478', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079478', 'MAT-CB-10|SN-G002-10-004', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-004", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('4a19a60a-1295-49ab-958c-5edb860b2777', 'de685fa3-745f-4ea4-b805-5f290c8fa6db', 'LBL-20260728071234079575', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079575', 'MAT-CB-10|SN-G002-10-005', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-005", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('5728ea66-363a-4d99-bc19-e64356843b57', '26145f54-b8e3-4ac8-a41b-8ef4bfde526a', 'LBL-20260728071234079665', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079665', 'MAT-CB-10|SN-G002-10-006', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-006", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('184a6b1d-f35e-465f-a113-c915fe836c76', '3b8d189d-7836-49df-9423-c6a72edb7a92', 'LBL-20260728071234079752', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079752', 'MAT-CB-10|SN-G002-10-007', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-007", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('bec6a3b1-07e9-4dc7-a7b6-6d186808e419', 'e2714b2a-25c3-49a4-9a85-5ba27d9311bd', 'LBL-20260728071234079826', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079826', 'MAT-CB-10|SN-G002-10-008', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-008", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d22dc626-ca84-4889-9910-809910440654', 'ace5ef7d-de56-473d-9ce1-8877981f8104', 'LBL-20260728071234079888', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079888', 'MAT-CB-10|SN-G002-10-009', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-009", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('375cf593-f028-42f1-abca-814f3c14fa1c', '07bf73f7-bbfb-4a7d-a419-751019e2e1e6', 'LBL-20260728071234079955', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260728071234079955', 'MAT-CB-10|SN-G002-10-010', '{"document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-G002-10-010", "quantity": "1", "uom": "EA"}', '2026-07-28 12:42:34.034679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('e3fef410-57d4-4176-b40a-ed4d4029b905', '54b0a9fb-8ee0-4cff-ab52-39b147340344', 'LBL-20260730125131471331', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260730125131471331', 'MAT-002', '{"document_no": "GR-99", "line_no": 10, "material_code": "MAT-002", "batch_code": "78", "su_no": "67", "quantity": "80", "uom": "UNIT"}', '2026-07-30 18:21:31.439191+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('957a4d57-6d59-418e-915f-6ccb0e5a0d0c', '0b19be7b-31f8-44d2-8a60-a2d84beb58dd', 'LBL-20260731082118365139', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082118365139', 'MAT-001', '{"document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "batch_code": "65", "su_no": "09", "quantity": "10", "uom": "UNIT"}', '2026-07-31 13:51:18.321028+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('8ea56b67-6a94-449d-b8b8-4f8a25f8ac70', '2a4bd1d6-f60e-4d10-98da-b5392afc2f4e', 'LBL-20260731082118365546', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082118365546', 'MAT-001', '{"document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "batch_code": "65", "su_no": "09", "quantity": "10", "uom": "UNIT"}', '2026-07-31 13:51:18.321028+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('37d161bc-aed5-41a3-9de4-4f8f9ddb48a4', '039ed209-8e0e-4b57-b00d-6a55d5cc4ca8', 'LBL-20260731082118365732', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082118365732', 'MAT-001', '{"document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "batch_code": "65", "su_no": "09", "quantity": "10", "uom": "UNIT"}', '2026-07-31 13:51:18.321028+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('138d8305-0fe1-4c0f-9f5d-8130fe352895', '1f20e873-7667-4ca1-9931-bc1e12e6b02f', 'LBL-20260731082118365916', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082118365916', 'MAT-001', '{"document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "batch_code": "65", "su_no": "09", "quantity": "10", "uom": "UNIT"}', '2026-07-31 13:51:18.321028+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b66c2ce9-1a89-4f47-b6ef-fc3b5766de2b', '99dd5a5e-5238-4086-bde0-72385d290255', 'LBL-20260731082118366097', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082118366097', 'MAT-001', '{"document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "batch_code": "65", "su_no": "09", "quantity": "10", "uom": "UNIT"}', '2026-07-31 13:51:18.321028+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('a62af645-ef64-489e-a001-292d2041bf2f', '7ad42dc5-dd40-4002-a4df-68e5502bbead', 'LBL-20260731082625225361', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082625225361', 'MAT-001', '{"document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "batch_code": "87", "su_no": "99", "quantity": "40", "uom": "UNIT"}', '2026-07-31 13:56:25.208397+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('48be5195-951a-46a2-ae8d-02b47d3379f3', '7136e63e-da2f-4dbd-8d58-68a8879b4770', 'LBL-20260731082625225776', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082625225776', 'MAT-001', '{"document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "batch_code": "87", "su_no": "99", "quantity": "40", "uom": "UNIT"}', '2026-07-31 13:56:25.208397+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('9dcf06b6-7b67-4c7f-bed7-d0c0aec3f886', 'cadd8540-da24-4a81-af9e-1fb372cacc62', 'LBL-20260731082625226039', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082625226039', 'MAT-001', '{"document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "batch_code": "87", "su_no": "99", "quantity": "40", "uom": "UNIT"}', '2026-07-31 13:56:25.208397+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('fa2d0566-feb0-46e1-b44c-75d5f7696d89', '203cf8d7-d6c0-47f9-8587-0cb105fb37e2', 'LBL-20260731082625226249', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082625226249', 'MAT-001', '{"document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "batch_code": "87", "su_no": "99", "quantity": "40", "uom": "UNIT"}', '2026-07-31 13:56:25.208397+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('0d238f36-bc53-4c66-944b-fc574c3382db', '2c0b2971-a4cd-4502-8fc9-b03c40764042', 'LBL-20260731082625226459', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260731082625226459', 'MAT-001', '{"document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "batch_code": "87", "su_no": "99", "quantity": "40", "uom": "UNIT"}', '2026-07-31 13:56:25.208397+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('4681f585-dd83-459b-b578-652b63bb025a', '16f0219b-7e54-4ac7-a523-043321e6ace2', 'LBL-20260803085256060925', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256060925', 'MAT-CB-10|SN-GR-102-10-001', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-001", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('db4d34ab-e40d-49bc-9a61-17c87d89dcc3', '759a5c93-b509-4436-9be4-22709b5c3023', 'LBL-20260803085256061345', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256061345', 'MAT-CB-10|SN-GR-102-10-002', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-002", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('e510c93a-4f80-4ac2-aef6-9524dae00040', '6a02453a-e4b6-4e0c-be38-b44c4a62cc1b', 'LBL-20260803085256061539', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256061539', 'MAT-CB-10|SN-GR-102-10-003', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-003", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d4f3be37-2d60-4377-af45-85df9788af4e', '3c76ce18-ec92-4664-96e5-77730b86178e', 'LBL-20260803085256061730', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256061730', 'MAT-CB-10|SN-GR-102-10-004', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-004", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('9f3d263b-eb5e-434d-b23b-5ed7f7f7f103', 'c78dbbc8-f7e1-46aa-8a41-0a886bbc0485', 'LBL-20260803085256061912', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256061912', 'MAT-CB-10|SN-GR-102-10-005', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-005", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('5eac7058-10f3-418c-93cc-f69aec76e73e', 'c0dbee70-5a07-46d9-bb98-3eb82cf882bc', 'LBL-20260803085256062084', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256062084', 'MAT-CB-10|SN-GR-102-10-006', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-006", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('8db88520-bb95-4164-b595-faea913a6393', 'ae8b110b-7cae-4f7a-bbef-f227bc2dfc51', 'LBL-20260803085256062268', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256062268', 'MAT-CB-10|SN-GR-102-10-007', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-007", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('8761b50a-5378-4866-843a-58fd09af902e', 'd684fb67-3c9e-4d43-84bf-7f780ce69d67', 'LBL-20260803085256062448', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256062448', 'MAT-CB-10|SN-GR-102-10-008', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-008", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('487dc63f-448e-4abc-8ca1-5ddd973f5cb1', 'dfa2bdbe-7854-4f07-a564-8ce6a8d77712', 'LBL-20260803085256062668', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256062668', 'MAT-CB-10|SN-GR-102-10-009', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-009", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('4ded0081-40a0-4fdf-a116-26c786b0f69e', '14ac4ee3-7e28-46f9-9806-6bab7506886e', 'LBL-20260803085256062843', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803085256062843', 'MAT-CB-10|SN-GR-102-10-010', '{"document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-102-10-010", "quantity": "1", "uom": "BOX"}', '2026-08-03 14:22:56.019266+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('81b2c279-c71f-444d-89f9-7a51d978f672', 'abb54790-c166-40fd-868e-9699531950fa', 'LBL-20260803085504582046', 'REPRINT', 'RFID', 'QR_ONLY', NULL, 'REPLACE_WITH_NEW_CODE', 'SDFGHJ', 'LBL-20260803085504582046', 'MAT-CB-10', '{"replaces_label_no": "LBL-20260803085256062843"}', '2026-08-03 14:25:04.558679+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('3505a3d7-7bde-427a-86d7-ee0615884b3b', '51a2d8d4-80c3-4730-8382-e75057de790f', 'LBL-20260803090133846958', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133846958', 'MAT-CB-10|SN-GR-20260803090057245557-10-001', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-001", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('7460763c-bf62-4e6e-957d-d4e7eaa4c1f3', '1fe38285-b27d-4bea-9fdc-bd0621f7b76c', 'LBL-20260803090133847375', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133847375', 'MAT-CB-10|SN-GR-20260803090057245557-10-002', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-002", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d2f0953f-4791-442e-98f6-861ed542c278', '731606dd-3224-48ff-9247-38abc309495a', 'LBL-20260803090133847589', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133847589', 'MAT-CB-10|SN-GR-20260803090057245557-10-003', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-003", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('1de96f20-6a70-4b56-9637-09713f3c03eb', 'c60e2bcc-2813-4eb8-bd52-f1d8957ea7b5', 'LBL-20260803090133847796', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133847796', 'MAT-CB-10|SN-GR-20260803090057245557-10-004', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-004", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('36b87464-a1d5-4331-97f6-ed89ef14ca09', '24351bff-e21d-493c-b3c6-138b114eeb78', 'LBL-20260803090133847983', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133847983', 'MAT-CB-10|SN-GR-20260803090057245557-10-005', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-005", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('3564dfdf-19cd-4283-985d-33023a1f2836', '958d0162-289d-4b0e-b853-b89b8c041199', 'LBL-20260803090133848167', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133848167', 'MAT-CB-10|SN-GR-20260803090057245557-10-006', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-006", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('ba9357d5-044a-4911-85fb-e1dfb72399ec', '52d50d68-4e9e-4ba4-90e0-9d64f8da6fb0', 'LBL-20260803090133848353', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133848353', 'MAT-CB-10|SN-GR-20260803090057245557-10-007', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-007", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b4247294-fdad-470d-aee8-2bd6899f3506', 'a082e9e9-cb54-4237-9c20-d9856d6bcc77', 'LBL-20260803090133848536', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133848536', 'MAT-CB-10|SN-GR-20260803090057245557-10-008', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-008", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b626e4a1-0ade-438a-a06c-79a472a3d627', '22915ff2-8130-494a-815a-ee482d75cb5d', 'LBL-20260803090133848727', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133848727', 'MAT-CB-10|SN-GR-20260803090057245557-10-009', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-009", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('fe0776ff-c68f-42b3-85b0-54ef8bb8474a', '150dba49-1f66-4d46-8ecb-f2531ae65074', 'LBL-20260803090133848900', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260803090133848900', 'MAT-CB-10|SN-GR-20260803090057245557-10-010', '{"document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-20260803090057245557-10-010", "quantity": "1", "uom": "EA"}', '2026-08-03 14:31:33.820923+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('da858300-e77e-485d-936a-5a5a62a0a4e3', '445c0147-2b2e-4777-8428-4cd023e42a5a', 'LBL-20260804131553150816', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553150816', 'MAT-GLOVES-L|SN-GRSHU-10-001', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-001", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('1e821fd0-bb4b-4eb6-988f-b1ccaea670da', '1b5ba3df-a2db-420a-9669-1eed3c98ad8d', 'LBL-20260804131553151355', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151355', 'MAT-GLOVES-L|SN-GRSHU-10-002', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-002", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('a8a04e0c-4539-4452-bf85-e31783456d88', '3bf6e86d-3a43-47e3-81ae-9a3aec7edc3c', 'LBL-20260804131553151465', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151465', 'MAT-GLOVES-L|SN-GRSHU-10-003', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-003", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('28575736-4e54-401c-912b-56d965120af0', '7d146d60-7015-4bb7-880d-ee265b110eec', 'LBL-20260804131553151547', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151547', 'MAT-GLOVES-L|SN-GRSHU-10-004', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-004", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('c60e905f-1009-477c-8b31-18c27e92ae34', '5f0e8364-073a-4859-8aa8-5161d3b4ee91', 'LBL-20260804131553151631', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151631', 'MAT-GLOVES-L|SN-GRSHU-10-005', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-005", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('ebe5e64d-6b62-4d22-bb12-ca991793efee', '2da45232-e296-46ba-9491-a35ecfc52f00', 'LBL-20260804131553151707', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151707', 'MAT-GLOVES-L|SN-GRSHU-10-006', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-006", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('da57e66a-b36f-44c3-8929-401e3ef87c4a', '8c4ef5bc-e6b7-4685-9c37-04d0dac294fd', 'LBL-20260804131553151843', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151843', 'MAT-GLOVES-L|SN-GRSHU-10-007', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-007", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d72e9a84-09c8-4b8e-adbb-9f850940e7f7', 'a79c0d75-b6d3-431a-acb6-11290c1b882b', 'LBL-20260804131553151942', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553151942', 'MAT-GLOVES-L|SN-GRSHU-10-008', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-008", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('6f007a90-7e76-4e6e-9c90-e53f0c016e3d', '7e8594d9-24ee-4191-a6b3-7ff7e495d456', 'LBL-20260804131553152042', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553152042', 'MAT-GLOVES-L|SN-GRSHU-10-009', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-009", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b00dc065-4c4e-467c-81fa-e065cea5fde2', 'cae2ef4b-9f14-4a59-a346-76277c233c09', 'LBL-20260804131553152116', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260804131553152116', 'MAT-GLOVES-L|SN-GRSHU-10-010', '{"document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRSHU-10-010", "quantity": "1", "uom": "PR"}', '2026-08-04 18:45:53.125824+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('263d942e-1697-416b-9f62-5afd5cb5b86a', 'db9f4a06-bb74-4551-b26f-4b26129f9f0b', 'LBL-20260805085908320208', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908320208', 'MAT-GLOVES-L|SN-GRN-123321-10-001', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-001", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b56fca63-60a3-48e9-9f66-959b9b7b6e90', '20b07469-558f-430b-b999-f36d4da0fa6c', 'LBL-20260805085908320797', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908320797', 'MAT-GLOVES-L|SN-GRN-123321-10-002', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-002", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d5070b65-3b41-4102-a732-166fdb906b32', 'b528aba5-1bdf-4eb7-9c19-988894b38c5a', 'LBL-20260805085908321063', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908321063', 'MAT-GLOVES-L|SN-GRN-123321-10-003', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-003", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('2e839ac3-0a5e-42f0-a7d1-b875d9552bd5', '3cded794-e572-48a0-b8cf-5681991b30eb', 'LBL-20260805085908321268', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908321268', 'MAT-GLOVES-L|SN-GRN-123321-10-004', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-004", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('1660d5c7-29be-4e25-832a-7a495347a2f2', '49cbb0a1-a4a9-4ff5-b164-64262c5e1009', 'LBL-20260805085908321453', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908321453', 'MAT-GLOVES-L|SN-GRN-123321-10-005', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-005", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('86c344bc-79d9-49b7-a2c1-7d8994ef02ec', '6f6b6fe6-5474-4e5d-9cf9-01a38ff5292b', 'LBL-20260805085908321636', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908321636', 'MAT-GLOVES-L|SN-GRN-123321-10-006', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-006", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('b3df11ca-8e5f-4478-8e24-5a05acbfb0c5', 'f8f3ec79-28f6-4938-93c9-a928275b6525', 'LBL-20260805085908321829', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908321829', 'MAT-GLOVES-L|SN-GRN-123321-10-007', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-007", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('cf79e9d6-028b-43d3-87b8-5808d2c9eaec', 'cfdc785a-2286-46b6-abca-a9ae6962e917', 'LBL-20260805085908322063', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908322063', 'MAT-GLOVES-L|SN-GRN-123321-10-008', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-008", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('ed0e4353-e232-4151-8a89-1df87faba949', 'bbd91ae8-bb64-4a31-90c0-a91057d25e36', 'LBL-20260805085908322268', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908322268', 'MAT-GLOVES-L|SN-GRN-123321-10-009', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-009", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('e1a92a7d-5f3c-490a-8be5-7b0d9ae9bfef', '806ab0b3-9e6b-46b7-a406-1e9620aecfee', 'LBL-20260805085908322455', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805085908322455', 'MAT-GLOVES-L|SN-GRN-123321-10-010', '{"document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "serial_no": "SN-GRN-123321-10-010", "quantity": "1", "uom": "UNIT"}', '2026-08-05 14:29:08.282413+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('48c7b21e-33b0-42b7-b0c5-d3a35e5d5513', '9848a38b-fe3a-4d20-aa68-8f4454abd9a2', 'LBL-20260805094638803205', 'PRINT', 'RFID', 'BARCODE_ONLY', NULL, NULL, NULL, 'LBL-20260805094638803205', 'MAT-LB-12V', '{"document_no": "GR2030", "line_no": 10, "material_code": "MAT-LB-12V", "batch_code": "MAT-WW", "su_no": null, "quantity": "10", "uom": "EA"}', '2026-08-05 15:16:38.777121+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d282f478-5101-4773-8ab5-2089814621b7', '3a94a6e4-d74f-4638-8f32-4f7ebeb797e5', 'LBL-20260805125835013876', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835013876', 'MAT-CB-10|SN-GR-103-10-001', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-001", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('9b0c2a4a-b08a-416f-85e1-bf6029d9c536', '5fa3b21b-cdfe-4437-8fc3-16e2446e1e6a', 'LBL-20260805125835014607', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835014607', 'MAT-CB-10|SN-GR-103-10-002', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-002", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('834240d9-9fcf-4e38-ba95-b0a40a11b5ca', '4332166d-dbf8-45d0-9889-bde9075e86f0', 'LBL-20260805125835014827', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835014827', 'MAT-CB-10|SN-GR-103-10-003', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-003", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('018993c9-cc03-4f79-a4dc-bc8820620dea', '82f0085e-df40-4524-9343-24e3c2ef5954', 'LBL-20260805125835014976', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835014976', 'MAT-CB-10|SN-GR-103-10-004', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-004", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('50cc7819-b742-40de-9cd4-d75f5605d4eb', '8b353e0d-a58c-420f-a2c2-42c24b231b53', 'LBL-20260805125835015096', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835015096', 'MAT-CB-10|SN-GR-103-10-005', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-005", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('fdc215e8-0e57-4c95-9d6c-8c477f86f9fd', '3fc6d798-d009-48af-9368-e92b0b0a81e4', 'LBL-20260805125835015208', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835015208', 'MAT-CB-10|SN-GR-103-10-006', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-006", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('d92c1734-8421-48d9-a853-dd349b944af9', 'f460266d-3484-413f-ba66-6c8e41e58e39', 'LBL-20260805125835015327', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835015327', 'MAT-CB-10|SN-GR-103-10-007', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-007", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('22760a80-5348-41f9-bf1d-acc8bac9a66e', 'e74c737c-2624-4637-b73f-97e6fedb1826', 'LBL-20260805125835015440', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835015440', 'MAT-CB-10|SN-GR-103-10-008', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-008", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('6d0db11f-a050-4354-b0aa-d5beb505374b', 'c03255cc-65cc-4bb3-9cea-ecdc14af8d9c', 'LBL-20260805125835015572', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835015572', 'MAT-CB-10|SN-GR-103-10-009', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-009", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);
INSERT INTO public.warehouse_label_events VALUES ('f5d06a79-a68c-434b-9361-80cb6f0387b3', '268586e6-15ca-4d5c-be1e-f0a65bd10f90', 'LBL-20260805125835015690', 'PRINT', 'RFID', 'QR_ONLY', NULL, NULL, NULL, 'LBL-20260805125835015690', 'MAT-CB-10|SN-GR-103-10-010', '{"document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "serial_no": "SN-GR-103-10-010", "quantity": "1", "uom": "BOX"}', '2026-08-05 18:28:34.984628+05:30', 4);


--
-- Data for Name: warehouse_labels; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_labels VALUES ('c58be4f4-4fd4-4b51-a3f6-79e34c55ca86', 'LBL-20260722063215743736', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 'cb70511a-8743-4c5e-80f8-4fc6b8f7df4a', '15eafff4-d6bd-4c0d-a945-7840550c795e', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'df657bf9-c32c-4257-afeb-038174c1b5fe', 10.000, 'EA', 1, '2026-07-22 12:05:37.664132+05:30', 4, 'OK', 'CANCELLED', '{"label_no": "LBL-20260722063215743736", "document_no": "GR-29", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063215743736", "qr_value": "MAT-CB-10", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "OK", "cancelled_at": "2026-07-22T06:35:37.664132+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722063537664138"}', '2026-07-22 12:02:15.722022+05:30', '2026-07-22 12:05:37.645876+05:30');
INSERT INTO public.warehouse_labels VALUES ('c2e34e0e-3b57-4612-9078-864d6f099152', 'LBL-20260722063232872584', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', '6664a60a-c783-4fe8-a0c3-8f475fcede8e', 'e5bfa63a-e4cf-44de-8ad6-186422cae69a', '7f759cf9-8b21-4728-87dc-f09559c7097d', '190b09b7-b4ff-41be-b8fd-b500ecdbd897', 20.000, 'KG', 1, '2026-07-22 12:06:09.089707+05:30', 4, 'OK', 'CANCELLED', '{"label_no": "LBL-20260722063232872584", "document_no": "GR-29", "line_no": 20, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063232872584", "qr_value": "MAT-GLOVES-L", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "OK", "cancelled_at": "2026-07-22T06:36:09.089707+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722063609089721"}', '2026-07-22 12:02:32.8626+05:30', '2026-07-22 12:06:09.078421+05:30');
INSERT INTO public.warehouse_labels VALUES ('77dd4714-38ad-4e9d-bfb8-6cd98f16cacb', 'LBL-20260722063630625721', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', '168228d7-9d8b-4679-a561-1024f006725a', NULL, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', 'dea11301-e8d8-4b01-80eb-1e3832d85c8b', 990.000, 'L', 1, '2026-07-22 12:06:30.625697+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722063630625721", "document_no": "GR-20260717041428419549", "line_no": 20, "material_code": "MAT-OIL-5W30", "material_name": "Synthetic Motor Oil 5W-30 (1 Qt)", "printer_name": "OK", "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063630625721", "qr_value": "MAT-OIL-5W30"}', '2026-07-22 12:06:30.613372+05:30', '2026-07-22 12:06:30.613372+05:30');
INSERT INTO public.warehouse_labels VALUES ('5446b8af-0d2a-4b10-8a4d-a631e5c8d322', 'LBL-20260720084315522085', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', 'f8677cf0-cb77-48ab-9f96-b3f17382809a', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 10.000, 'EA', 1, '2026-07-22 12:06:50.795702+05:30', 4, 'GDGD', 'CANCELLED', '{"label_no": "LBL-20260720084315522085", "document_no": "GR-20260717041428419549", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260720084315522085", "qr_value": "MAT-CB-10", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "GDGD", "cancelled_at": "2026-07-22T06:36:50.795702+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722063650795712"}', '2026-07-20 14:13:15.494551+05:30', '2026-07-22 12:06:50.786619+05:30');
INSERT INTO public.warehouse_labels VALUES ('3786582b-6d1a-43ae-8f9a-9f12a2d5fb7b', 'LBL-20260722063650795712', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', 'f8677cf0-cb77-48ab-9f96-b3f17382809a', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 10.000, 'EA', 1, '2026-07-22 12:06:50.795702+05:30', 4, 'GDGD', 'ACTIVE', '{"label_no": "LBL-20260722063650795712", "document_no": "GR-20260717041428419549", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063650795712", "qr_value": "MAT-CB-10", "replaces_label_no": "LBL-20260720084315522085"}', '2026-07-22 12:06:50.786619+05:30', '2026-07-22 12:06:50.786619+05:30');
INSERT INTO public.warehouse_labels VALUES ('26546757-7df1-4dff-978f-6d69c127c778', 'LBL-20260722063255819336', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 'c4c9f635-3811-447a-90ec-fe305fe70111', '93bbf80b-a853-4c67-a504-21775bed89e2', '6c8965d3-df4c-4e32-867b-b2b3472150fd', '8d01237b-fa00-40ec-9928-98aa622a51c7', 50.000, 'EA', 1, '2026-07-22 12:07:10.072164+05:30', 4, 'DD', 'CANCELLED', '{"label_no": "LBL-20260722063255819336", "document_no": "GR-29", "line_no": 30, "material_code": "MAT-LB-12V", "material_name": "Lithium Battery 12V", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063255819336", "qr_value": "MAT-LB-12V", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "DD", "cancelled_at": "2026-07-22T06:37:10.072164+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722063710072183"}', '2026-07-22 12:02:55.809143+05:30', '2026-07-22 12:07:10.066583+05:30');
INSERT INTO public.warehouse_labels VALUES ('fd49fa70-1709-46a3-a639-006c5433956a', 'LBL-20260722063537664138', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 'cb70511a-8743-4c5e-80f8-4fc6b8f7df4a', '15eafff4-d6bd-4c0d-a945-7840550c795e', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'df657bf9-c32c-4257-afeb-038174c1b5fe', 10.000, 'EA', 1, '2026-07-22 12:07:26.044473+05:30', 4, 'DD', 'CANCELLED', '{"label_no": "LBL-20260722063537664138", "document_no": "GR-29", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063537664138", "qr_value": "MAT-CB-10", "replaces_label_no": "LBL-20260722063215743736", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "DD", "cancelled_at": "2026-07-22T06:37:26.044473+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722063726044485"}', '2026-07-22 12:05:37.645876+05:30', '2026-07-22 12:07:26.034283+05:30');
INSERT INTO public.warehouse_labels VALUES ('f70dde3e-ba02-4f0d-af38-7b151120fc8f', 'LBL-20260722063726044485', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 'cb70511a-8743-4c5e-80f8-4fc6b8f7df4a', '15eafff4-d6bd-4c0d-a945-7840550c795e', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 'df657bf9-c32c-4257-afeb-038174c1b5fe', 10.000, 'EA', 1, '2026-07-22 12:07:26.044473+05:30', 4, 'DD', 'ACTIVE', '{"label_no": "LBL-20260722063726044485", "document_no": "GR-29", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063726044485", "qr_value": "MAT-CB-10", "replaces_label_no": "LBL-20260722063537664138"}', '2026-07-22 12:07:26.034283+05:30', '2026-07-22 12:07:26.034283+05:30');
INSERT INTO public.warehouse_labels VALUES ('84f03728-11fb-4738-9f46-74a1be609f1a', 'LBL-20260722063609089721', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', '6664a60a-c783-4fe8-a0c3-8f475fcede8e', 'e5bfa63a-e4cf-44de-8ad6-186422cae69a', '7f759cf9-8b21-4728-87dc-f09559c7097d', '190b09b7-b4ff-41be-b8fd-b500ecdbd897', 20.000, 'KG', 1, '2026-07-22 12:10:20.703262+05:30', 4, 'OK', 'CANCELLED', '{"label_no": "LBL-20260722063609089721", "document_no": "GR-29", "line_no": 20, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063609089721", "qr_value": "MAT-GLOVES-L", "replaces_label_no": "LBL-20260722063232872584", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "OK", "cancelled_at": "2026-07-22T06:40:20.703262+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722064020703269"}', '2026-07-22 12:06:09.078421+05:30', '2026-07-22 12:10:20.678097+05:30');
INSERT INTO public.warehouse_labels VALUES ('d9723444-b12f-431f-a11b-8cb37a5c5d78', 'LBL-20260722063710072183', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', 'c4c9f635-3811-447a-90ec-fe305fe70111', '93bbf80b-a853-4c67-a504-21775bed89e2', '6c8965d3-df4c-4e32-867b-b2b3472150fd', '8d01237b-fa00-40ec-9928-98aa622a51c7', 50.000, 'EA', 1, '2026-07-22 12:07:10.072164+05:30', 4, 'DD', 'ACTIVE', '{"label_no": "LBL-20260722063710072183", "document_no": "GR-29", "line_no": 30, "material_code": "MAT-LB-12V", "material_name": "Lithium Battery 12V", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722063710072183", "qr_value": "MAT-LB-12V", "replaces_label_no": "LBL-20260722063255819336"}', '2026-07-22 12:07:10.066583+05:30', '2026-07-22 12:07:10.066583+05:30');
INSERT INTO public.warehouse_labels VALUES ('ba4c7bec-ee42-4b37-8d24-c9fbc3e4e885', 'LBL-20260722064020703269', '4d3f26a4-1749-4b23-a0eb-20c31a046d18', '6664a60a-c783-4fe8-a0c3-8f475fcede8e', 'e5bfa63a-e4cf-44de-8ad6-186422cae69a', '7f759cf9-8b21-4728-87dc-f09559c7097d', '190b09b7-b4ff-41be-b8fd-b500ecdbd897', 20.000, 'KG', 1, '2026-07-22 12:10:20.703262+05:30', 4, 'OK', 'ACTIVE', '{"label_no": "LBL-20260722064020703269", "document_no": "GR-29", "line_no": 20, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722064020703269", "qr_value": "MAT-GLOVES-L", "replaces_label_no": "LBL-20260722063609089721"}', '2026-07-22 12:10:20.678097+05:30', '2026-07-22 12:10:20.678097+05:30');
INSERT INTO public.warehouse_labels VALUES ('153c7623-c79b-4eb7-aa4e-199a5b5bc02c', 'LBL-20260722064345008943', 'd979016c-4f44-4d53-ad35-f3dff8c81b6c', '5a17d92e-fb62-4978-9917-53f77ce89513', NULL, 'ce42d575-a536-417a-9b0a-f949097eaec1', 'c2bcffd8-c6e7-43a9-9c0b-5448d12561a3', 10.000, 'PC', 1, '2026-07-22 12:13:45.00892+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722064345008943", "document_no": "OLL", "line_no": 20, "material_code": "MAT-SB-10FT", "material_name": "Steel Beam 10ft", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722064345008943", "qr_value": "MAT-SB-10FT"}', '2026-07-22 12:13:44.994573+05:30', '2026-07-22 12:13:44.994573+05:30');
INSERT INTO public.warehouse_labels VALUES ('b4e42132-c764-46a2-8cf0-ae73e17c61ef', 'LBL-20260722064332782248', 'd979016c-4f44-4d53-ad35-f3dff8c81b6c', '74b2c566-fd2f-4edf-b260-91c5902174e4', NULL, '69d0ae77-dbb1-438e-9351-8c27e9302bfd', '940dae5e-3cc7-41ed-b404-fee856096060', 1000.000, 'EA', 1, '2026-07-22 12:14:18.930416+05:30', 4, 'OK', 'CANCELLED', '{"label_no": "LBL-20260722064332782248", "document_no": "OLL", "line_no": 10, "material_code": "MAT-WRENCH-10", "material_name": "Wrench 10mm", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722064332782248", "qr_value": "MAT-WRENCH-10", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "OK", "cancelled_at": "2026-07-22T06:44:18.930416+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260722064418930427"}', '2026-07-22 12:13:32.761169+05:30', '2026-07-22 12:14:18.902932+05:30');
INSERT INTO public.warehouse_labels VALUES ('c67662bc-2427-4224-8cc0-ef3e976959f5', 'LBL-20260722064418930427', 'd979016c-4f44-4d53-ad35-f3dff8c81b6c', '74b2c566-fd2f-4edf-b260-91c5902174e4', NULL, '69d0ae77-dbb1-438e-9351-8c27e9302bfd', '940dae5e-3cc7-41ed-b404-fee856096060', 1000.000, 'EA', 1, '2026-07-22 12:14:18.930416+05:30', 4, 'OK', 'ACTIVE', '{"label_no": "LBL-20260722064418930427", "document_no": "OLL", "line_no": 10, "material_code": "MAT-WRENCH-10", "material_name": "Wrench 10mm", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722064418930427", "qr_value": "MAT-WRENCH-10", "replaces_label_no": "LBL-20260722064332782248"}', '2026-07-22 12:14:18.902932+05:30', '2026-07-22 12:14:18.902932+05:30');
INSERT INTO public.warehouse_labels VALUES ('c284108e-68c8-4d1a-b17e-278fdaf875c2', 'LBL-20260722064916521788', '505a2210-977a-491f-806f-ddf270f70988', '6fc4b09c-d4fa-4204-ae73-c9ec66642113', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '8d0dfbb6-bca1-482f-b1b6-c087cb214ab6', 1000.000, 'EA', 1, '2026-07-22 12:19:16.521767+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722064916521788", "document_no": "SSJS", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722064916521788", "qr_value": "MAT-CB-10"}', '2026-07-22 12:19:16.508984+05:30', '2026-07-22 12:19:16.508984+05:30');
INSERT INTO public.warehouse_labels VALUES ('7fcf7fea-4a15-4b14-9282-38ba77cac4bb', 'LBL-20260722065216075722', 'c2b5fea2-44de-489b-8605-1fb5126080fb', '8f96a7e5-7a49-4495-8ed8-0ac9492892d0', NULL, '126be7d1-ec60-4c2e-b624-ae4dc85a6380', '7fe5e010-5e3b-4be2-9c5a-ccd2656dd043', 1000.000, 'EA', 1, '2026-07-22 12:22:16.075707+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722065216075722", "document_no": "GR-02002", "line_no": 10, "material_code": "MAT-PALLET-WD", "material_name": "Wooden Pallet 48x40", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722065216075722", "qr_value": "MAT-PALLET-WD"}', '2026-07-22 12:22:16.04806+05:30', '2026-07-22 12:22:16.04806+05:30');
INSERT INTO public.warehouse_labels VALUES ('3e718efa-8213-4260-9e8a-a85775b65856', 'LBL-20260722065741413602', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '21f0d823-ea79-4bd4-9019-8947b8c2eda9', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '951973d4-6520-400e-a539-46334e48305e', 11000.000, 'EA', 1, '2026-07-22 12:27:41.413596+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722065741413602", "document_no": "JB-99292", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722065741413602", "qr_value": "MAT-CB-10"}', '2026-07-22 12:27:41.39549+05:30', '2026-07-22 12:27:41.39549+05:30');
INSERT INTO public.warehouse_labels VALUES ('4ab1d412-8292-4750-ac5b-57e1d134cc3a', 'LBL-20260722070312982197', 'e5350938-3537-48dd-916b-dd2dfa795fb5', 'a904efa8-20d0-4156-b39e-9d4ef090885e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', 10000.000, 'PR', 1, '2026-07-22 12:33:12.982186+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722070312982197", "document_no": "GR1710", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722070312982197", "qr_value": "MAT-GLOVES-L"}', '2026-07-22 12:33:12.967347+05:30', '2026-07-22 12:33:12.967347+05:30');
INSERT INTO public.warehouse_labels VALUES ('34d16b89-8fab-4992-94ec-eba1792cdd4e', 'LBL-20260722073342524513', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '77ed3025-8131-4076-8dd4-014db0c18b14', '7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 10.000, 'EA', 1, '2026-07-22 13:03:42.524501+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260722073342524513", "document_no": "GR-100", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260722073342524513", "qr_value": "MAT-CB-10"}', '2026-07-22 13:03:42.510731+05:30', '2026-07-22 13:03:42.510731+05:30');
INSERT INTO public.warehouse_labels VALUES ('21e7afe5-7ca3-4ebe-b523-7d08a2dc3178', 'LBL-20260723050101758461', '8f6ee81a-6600-44e4-a593-66ece424e6d3', 'e8f25227-7f42-499f-9899-2376c5115840', 'e9c17ec2-b866-4fe2-9c15-5fccbf0496fc', '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'a698337d-3b5b-4350-91a7-e2b0de4058c4', 20.000, 'EA', 1, '2026-07-23 10:31:01.758443+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260723050101758461", "document_no": "GR-100", "line_no": 30, "material_code": "MAT-LB-12V", "material_name": "Lithium Battery 12V", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260723050101758461", "qr_value": "MAT-LB-12V"}', '2026-07-23 10:31:01.742971+05:30', '2026-07-23 10:31:01.742971+05:30');
INSERT INTO public.warehouse_labels VALUES ('1247d0d6-a7f3-4eaa-8c34-87dde3f3925d', 'LBL-20260727125416367927', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '9041dee2-f5d3-4ac8-96dd-1b3a3f8a2f39', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1200.000, 'PC', 1, '2026-07-27 18:24:16.367914+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260727125416367927", "document_no": "5000001004", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260727125416367927", "qr_value": "MAT-CB-10"}', '2026-07-27 18:24:16.315995+05:30', '2026-07-27 18:24:16.315995+05:30');
INSERT INTO public.warehouse_labels VALUES ('b56a401a-0746-4aa4-b1e6-cd046ffd6451', 'LBL-20260728065333061375', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061375", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061375", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-001"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('d714832c-f02e-4b89-b5c0-fecb5118efbc', 'LBL-20260728065333061557', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061557", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061557", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-002"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('dfc3a5a2-13d1-479b-a113-1e9db9d8cb59', 'LBL-20260728065333061644', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061644", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061644", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-003"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('4f383089-c1de-44a4-81f8-2007ad31aa72', 'LBL-20260728065333061721', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061721", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061721", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-004"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('7e63e8f7-c768-454c-918b-2a27458a01dd', 'LBL-20260728065333061801', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061801", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061801", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-005"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('69f527c5-ac90-47f2-9994-5b5457c69901', 'LBL-20260728065333061875', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061875", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061875", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-006"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('dd7441fe-edf1-4931-bf63-563ade396e0b', 'LBL-20260728065333061946', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333061946", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333061946", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-007"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('ec27a42b-3453-4667-b837-8b23832c60e2', 'LBL-20260728065333062019', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333062019", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333062019", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-008"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('53f9200b-498f-42ec-befc-f1cf43d91b4c', 'LBL-20260728065333062096', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333062096", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333062096", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-009"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('a2c42b54-4b8c-4975-9424-74c93bf18866', 'LBL-20260728065333062161', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:33.061365+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065333062161", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065333062161", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-010"}', '2026-07-28 12:23:33.045749+05:30', '2026-07-28 12:23:33.045749+05:30');
INSERT INTO public.warehouse_labels VALUES ('07e1f90f-32a5-405b-9bf2-8b6e32d975c2', 'LBL-20260728065344025894', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344025894", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344025894", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-001"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('15b4ac8e-93aa-4e2d-9df9-8de2b04b02ae', 'LBL-20260728065344026087', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026087", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026087", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-002"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('e035e1e1-e085-4dfb-a6bc-9a7fd11a6981', 'LBL-20260728065344026170', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026170", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026170", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-003"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('a0e3baf4-e0bc-4928-aada-2bed1a25abcb', 'LBL-20260728065344026246', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026246", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026246", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-004"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('e14f276e-a382-48fb-94c8-0ad0e86a83e2', 'LBL-20260728065344026337', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026337", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026337", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-005"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('c5452147-0e59-4bc5-9234-62648431d4fd', 'LBL-20260728065344026415', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026415", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026415", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-006"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('68b65433-26e7-47ca-ba9e-cd77f56df02e', 'LBL-20260728065344026497', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026497", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026497", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-007"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('f3022192-ebe5-46f0-82bb-97c1c86df336', 'LBL-20260728065344026587', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026587", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026587", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-008"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('e371643b-e46b-4080-a178-e68b960b02f8', 'LBL-20260728065344026664', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026664", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026664", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-009"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('df5aa985-adb6-43a5-af1a-1353965df822', 'LBL-20260728065344026744', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-07-28 12:23:44.025883+05:30', 2, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065344026744", "document_no": "GRN100111", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN100111-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065344026744", "qr_value": "MAT-GLOVES-L|SN-GRN100111-10-010"}', '2026-07-28 12:23:43.986883+05:30', '2026-07-28 12:23:43.986883+05:30');
INSERT INTO public.warehouse_labels VALUES ('c6be26bf-a822-4e92-b342-8f886ae8d133', 'LBL-20260728065950127075', '283c721e-80e7-45aa-bc84-af0d11bdb9a0', '54067d47-dba9-47e6-ba66-7882d4e7a4de', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 10.000, 'EA', 1, '2026-07-28 12:29:50.127047+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728065950127075", "document_no": "GRN", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728065950127075", "qr_value": "MAT-CB-10"}', '2026-07-28 12:29:50.078869+05:30', '2026-07-28 12:29:50.078869+05:30');
INSERT INTO public.warehouse_labels VALUES ('7b6be6a8-46ab-427d-871f-a7e0e0aa84ff', 'LBL-20260728070452834714', 'a513150f-9be5-4395-b536-13fb6b375d83', '48e21cb3-7022-4509-874f-c074ba304e08', 'c44aa0ae-6c9d-483c-b347-54af88dcf12c', '075d6ada-35be-4538-938b-014afd7fb91f', 'da107378-e7a8-4b1b-a320-7114f47975ae', 200.000, 'UNIT', 1, '2026-07-28 12:34:52.834687+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728070452834714", "document_no": "SAP-GR-1003", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728070452834714", "qr_value": "MAT-001"}', '2026-07-28 12:34:52.819997+05:30', '2026-07-28 12:34:52.819997+05:30');
INSERT INTO public.warehouse_labels VALUES ('7887d984-31d6-4f0d-a6e3-e1f6100b1743', 'LBL-20260728070452851457', 'a513150f-9be5-4395-b536-13fb6b375d83', 'ac50ae9d-9d33-436e-8a0c-fb54c0cc8dee', '4f01c551-cce7-4939-8e47-4e61b30f0af1', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'c2cc74bb-b041-4fd7-b41a-a18d0c6cbcd6', 75.000, 'UNIT', 1, '2026-07-28 12:34:52.834687+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728070452851457", "document_no": "SAP-GR-1003", "line_no": 20, "material_code": "MAT-002", "material_name": "Standard Gear Assembly", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728070452851457", "qr_value": "MAT-002"}', '2026-07-28 12:34:52.819997+05:30', '2026-07-28 12:34:52.819997+05:30');
INSERT INTO public.warehouse_labels VALUES ('e0ac2b39-7b11-4ddd-93b5-5a6e4dbdea6b', 'LBL-20260728071234078818', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234078818", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234078818", "qr_value": "MAT-CB-10|SN-G002-10-001"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('37d49f16-059b-4033-a1a3-33c56c0bb802', 'LBL-20260728071234079276', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079276", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079276", "qr_value": "MAT-CB-10|SN-G002-10-002"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('ee2846d7-a2e2-4d9a-b479-86c9fef185c9', 'LBL-20260728071234079393', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079393", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079393", "qr_value": "MAT-CB-10|SN-G002-10-003"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('eaf49fb5-b877-4b59-bd12-343b5a1f6fac', 'LBL-20260728071234079478', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079478", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079478", "qr_value": "MAT-CB-10|SN-G002-10-004"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('de685fa3-745f-4ea4-b805-5f290c8fa6db', 'LBL-20260728071234079575', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079575", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079575", "qr_value": "MAT-CB-10|SN-G002-10-005"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('26145f54-b8e3-4ac8-a41b-8ef4bfde526a', 'LBL-20260728071234079665', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079665", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079665", "qr_value": "MAT-CB-10|SN-G002-10-006"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('3b8d189d-7836-49df-9423-c6a72edb7a92', 'LBL-20260728071234079752', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079752", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079752", "qr_value": "MAT-CB-10|SN-G002-10-007"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('e2714b2a-25c3-49a4-9a85-5ba27d9311bd', 'LBL-20260728071234079826', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079826", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079826", "qr_value": "MAT-CB-10|SN-G002-10-008"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('ace5ef7d-de56-473d-9ce1-8877981f8104', 'LBL-20260728071234079888', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079888", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079888", "qr_value": "MAT-CB-10|SN-G002-10-009"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('07bf73f7-bbfb-4a7d-a419-751019e2e1e6', 'LBL-20260728071234079955', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'd3ea31c4-f506-404b-9237-689733a096ca', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-07-28 12:42:34.078791+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260728071234079955", "document_no": "G002", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-G002-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260728071234079955", "qr_value": "MAT-CB-10|SN-G002-10-010"}', '2026-07-28 12:42:34.034679+05:30', '2026-07-28 12:42:34.034679+05:30');
INSERT INTO public.warehouse_labels VALUES ('54b0a9fb-8ee0-4cff-ab52-39b147340344', 'LBL-20260730125131471331', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '80f262c1-f2ba-46a2-a6aa-34961bf88d8f', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', 80.000, 'UNIT', 1, '2026-07-30 18:21:31.471311+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260730125131471331", "document_no": "GR-99", "line_no": 10, "material_code": "MAT-002", "material_name": "Standard Gear Assembly", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260730125131471331", "qr_value": "MAT-002"}', '2026-07-30 18:21:31.439191+05:30', '2026-07-30 18:21:31.439191+05:30');
INSERT INTO public.warehouse_labels VALUES ('0b19be7b-31f8-44d2-8a60-a2d84beb58dd', 'LBL-20260731082118365139', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '918310e4-c462-4bc6-a7f3-1e9c7c4535d7', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', 10.000, 'UNIT', 1, '2026-07-31 13:51:18.36512+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082118365139", "document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082118365139", "qr_value": "MAT-001"}', '2026-07-31 13:51:18.321028+05:30', '2026-07-31 13:51:18.321028+05:30');
INSERT INTO public.warehouse_labels VALUES ('2a4bd1d6-f60e-4d10-98da-b5392afc2f4e', 'LBL-20260731082118365546', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '918310e4-c462-4bc6-a7f3-1e9c7c4535d7', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', 10.000, 'UNIT', 1, '2026-07-31 13:51:18.36512+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082118365546", "document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082118365546", "qr_value": "MAT-001"}', '2026-07-31 13:51:18.321028+05:30', '2026-07-31 13:51:18.321028+05:30');
INSERT INTO public.warehouse_labels VALUES ('039ed209-8e0e-4b57-b00d-6a55d5cc4ca8', 'LBL-20260731082118365732', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '918310e4-c462-4bc6-a7f3-1e9c7c4535d7', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', 10.000, 'UNIT', 1, '2026-07-31 13:51:18.36512+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082118365732", "document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082118365732", "qr_value": "MAT-001"}', '2026-07-31 13:51:18.321028+05:30', '2026-07-31 13:51:18.321028+05:30');
INSERT INTO public.warehouse_labels VALUES ('1f20e873-7667-4ca1-9931-bc1e12e6b02f', 'LBL-20260731082118365916', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '918310e4-c462-4bc6-a7f3-1e9c7c4535d7', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', 10.000, 'UNIT', 1, '2026-07-31 13:51:18.36512+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082118365916", "document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082118365916", "qr_value": "MAT-001"}', '2026-07-31 13:51:18.321028+05:30', '2026-07-31 13:51:18.321028+05:30');
INSERT INTO public.warehouse_labels VALUES ('99dd5a5e-5238-4086-bde0-72385d290255', 'LBL-20260731082118366097', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '918310e4-c462-4bc6-a7f3-1e9c7c4535d7', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', 10.000, 'UNIT', 1, '2026-07-31 13:51:18.36512+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082118366097", "document_no": "GR-24", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082118366097", "qr_value": "MAT-001"}', '2026-07-31 13:51:18.321028+05:30', '2026-07-31 13:51:18.321028+05:30');
INSERT INTO public.warehouse_labels VALUES ('7ad42dc5-dd40-4002-a4df-68e5502bbead', 'LBL-20260731082625225361', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '6b1701cf-9c82-465f-a609-e7b4dc26a7f5', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', 40.000, 'UNIT', 1, '2026-07-31 13:56:25.22534+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082625225361", "document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082625225361", "qr_value": "MAT-001"}', '2026-07-31 13:56:25.208397+05:30', '2026-07-31 13:56:25.208397+05:30');
INSERT INTO public.warehouse_labels VALUES ('7136e63e-da2f-4dbd-8d58-68a8879b4770', 'LBL-20260731082625225776', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '6b1701cf-9c82-465f-a609-e7b4dc26a7f5', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', 40.000, 'UNIT', 1, '2026-07-31 13:56:25.22534+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082625225776", "document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082625225776", "qr_value": "MAT-001"}', '2026-07-31 13:56:25.208397+05:30', '2026-07-31 13:56:25.208397+05:30');
INSERT INTO public.warehouse_labels VALUES ('cadd8540-da24-4a81-af9e-1fb372cacc62', 'LBL-20260731082625226039', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '6b1701cf-9c82-465f-a609-e7b4dc26a7f5', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', 40.000, 'UNIT', 1, '2026-07-31 13:56:25.22534+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082625226039", "document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082625226039", "qr_value": "MAT-001"}', '2026-07-31 13:56:25.208397+05:30', '2026-07-31 13:56:25.208397+05:30');
INSERT INTO public.warehouse_labels VALUES ('203cf8d7-d6c0-47f9-8587-0cb105fb37e2', 'LBL-20260731082625226249', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '6b1701cf-9c82-465f-a609-e7b4dc26a7f5', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', 40.000, 'UNIT', 1, '2026-07-31 13:56:25.22534+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082625226249", "document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082625226249", "qr_value": "MAT-001"}', '2026-07-31 13:56:25.208397+05:30', '2026-07-31 13:56:25.208397+05:30');
INSERT INTO public.warehouse_labels VALUES ('2c0b2971-a4cd-4502-8fc9-b03c40764042', 'LBL-20260731082625226459', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '6b1701cf-9c82-465f-a609-e7b4dc26a7f5', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', 40.000, 'UNIT', 1, '2026-07-31 13:56:25.22534+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260731082625226459", "document_no": "GR-20260731082337137661", "line_no": 10, "material_code": "MAT-001", "material_name": "Widget Standard Type A", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260731082625226459", "qr_value": "MAT-001"}', '2026-07-31 13:56:25.208397+05:30', '2026-07-31 13:56:25.208397+05:30');
INSERT INTO public.warehouse_labels VALUES ('16f0219b-7e54-4ac7-a523-043321e6ace2', 'LBL-20260803085256060925', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256060925", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256060925", "qr_value": "MAT-CB-10|SN-GR-102-10-001"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('759a5c93-b509-4436-9be4-22709b5c3023', 'LBL-20260803085256061345', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256061345", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256061345", "qr_value": "MAT-CB-10|SN-GR-102-10-002"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('6a02453a-e4b6-4e0c-be38-b44c4a62cc1b', 'LBL-20260803085256061539', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256061539", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256061539", "qr_value": "MAT-CB-10|SN-GR-102-10-003"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('3c76ce18-ec92-4664-96e5-77730b86178e', 'LBL-20260803085256061730', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256061730", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256061730", "qr_value": "MAT-CB-10|SN-GR-102-10-004"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('c78dbbc8-f7e1-46aa-8a41-0a886bbc0485', 'LBL-20260803085256061912', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256061912", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256061912", "qr_value": "MAT-CB-10|SN-GR-102-10-005"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('c0dbee70-5a07-46d9-bb98-3eb82cf882bc', 'LBL-20260803085256062084', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256062084", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256062084", "qr_value": "MAT-CB-10|SN-GR-102-10-006"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('ae8b110b-7cae-4f7a-bbef-f227bc2dfc51', 'LBL-20260803085256062268', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256062268", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256062268", "qr_value": "MAT-CB-10|SN-GR-102-10-007"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('d684fb67-3c9e-4d43-84bf-7f780ce69d67', 'LBL-20260803085256062448', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256062448", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256062448", "qr_value": "MAT-CB-10|SN-GR-102-10-008"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('dfa2bdbe-7854-4f07-a564-8ce6a8d77712', 'LBL-20260803085256062668', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:22:56.060901+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803085256062668", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256062668", "qr_value": "MAT-CB-10|SN-GR-102-10-009"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:22:56.019266+05:30');
INSERT INTO public.warehouse_labels VALUES ('14ac4ee3-7e28-46f9-9806-6bab7506886e', 'LBL-20260803085256062843', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:25:04.582032+05:30', 4, 'SDFGHJ', 'CANCELLED', '{"label_no": "LBL-20260803085256062843", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-102-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085256062843", "qr_value": "MAT-CB-10|SN-GR-102-10-010", "reprint_policy": "REPLACE_WITH_NEW_CODE", "cancel_reason": "SDFGHJ", "cancelled_at": "2026-08-03T08:55:04.582032+00:00", "cancelled_by_user_id": 4, "replacement_label_no": "LBL-20260803085504582046"}', '2026-08-03 14:22:56.019266+05:30', '2026-08-03 14:25:04.558679+05:30');
INSERT INTO public.warehouse_labels VALUES ('abb54790-c166-40fd-868e-9699531950fa', 'LBL-20260803085504582046', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', 1.000, 'BOX', 1, '2026-08-03 14:25:04.582032+05:30', 4, 'SDFGHJ', 'ACTIVE', '{"label_no": "LBL-20260803085504582046", "document_no": "GR-102", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803085504582046", "qr_value": "MAT-CB-10", "replaces_label_no": "LBL-20260803085256062843"}', '2026-08-03 14:25:04.558679+05:30', '2026-08-03 14:25:04.558679+05:30');
INSERT INTO public.warehouse_labels VALUES ('51a2d8d4-80c3-4730-8382-e75057de790f', 'LBL-20260803090133846958', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133846958", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133846958", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-001"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('1fe38285-b27d-4bea-9fdc-bd0621f7b76c', 'LBL-20260803090133847375', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133847375", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133847375", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-002"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('731606dd-3224-48ff-9247-38abc309495a', 'LBL-20260803090133847589', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133847589", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133847589", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-003"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('c60e2bcc-2813-4eb8-bd52-f1d8957ea7b5', 'LBL-20260803090133847796', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133847796", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133847796", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-004"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('24351bff-e21d-493c-b3c6-138b114eeb78', 'LBL-20260803090133847983', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133847983", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133847983", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-005"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('958d0162-289d-4b0e-b853-b89b8c041199', 'LBL-20260803090133848167', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133848167", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133848167", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-006"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('52d50d68-4e9e-4ba4-90e0-9d64f8da6fb0', 'LBL-20260803090133848353', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133848353", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133848353", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-007"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('a082e9e9-cb54-4237-9c20-d9856d6bcc77', 'LBL-20260803090133848536', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133848536", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133848536", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-008"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('22915ff2-8130-494a-815a-ee482d75cb5d', 'LBL-20260803090133848727', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133848727", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133848727", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-009"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('150dba49-1f66-4d46-8ecb-f2531ae65074', 'LBL-20260803090133848900', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'EA', 1, '2026-08-03 14:31:33.846933+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260803090133848900", "document_no": "GR-20260803090057245557", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-20260803090057245557-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260803090133848900", "qr_value": "MAT-CB-10|SN-GR-20260803090057245557-10-010"}', '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_labels VALUES ('445c0147-2b2e-4777-8428-4cd023e42a5a', 'LBL-20260804131553150816', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553150816", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553150816", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-001"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('1b5ba3df-a2db-420a-9669-1eed3c98ad8d', 'LBL-20260804131553151355', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151355", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151355", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-002"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('3bf6e86d-3a43-47e3-81ae-9a3aec7edc3c', 'LBL-20260804131553151465', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151465", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151465", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-003"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('7d146d60-7015-4bb7-880d-ee265b110eec', 'LBL-20260804131553151547', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151547", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151547", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-004"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('5f0e8364-073a-4859-8aa8-5161d3b4ee91', 'LBL-20260804131553151631', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151631", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151631", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-005"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('2da45232-e296-46ba-9491-a35ecfc52f00', 'LBL-20260804131553151707', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151707", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151707", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-006"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('8c4ef5bc-e6b7-4685-9c37-04d0dac294fd', 'LBL-20260804131553151843', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151843", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151843", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-007"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('a79c0d75-b6d3-431a-acb6-11290c1b882b', 'LBL-20260804131553151942', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553151942", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553151942", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-008"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('7e8594d9-24ee-4191-a6b3-7ff7e495d456', 'LBL-20260804131553152042', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553152042", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553152042", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-009"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('cae2ef4b-9f14-4a59-a346-76277c233c09', 'LBL-20260804131553152116', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'PR', 1, '2026-08-04 18:45:53.150765+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260804131553152116", "document_no": "GRSHU", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRSHU-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260804131553152116", "qr_value": "MAT-GLOVES-L|SN-GRSHU-10-010"}', '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_labels VALUES ('db9f4a06-bb74-4551-b26f-4b26129f9f0b', 'LBL-20260805085908320208', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908320208", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908320208", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-001"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('20b07469-558f-430b-b999-f36d4da0fa6c', 'LBL-20260805085908320797', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908320797", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908320797", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-002"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('b528aba5-1bdf-4eb7-9c19-988894b38c5a', 'LBL-20260805085908321063', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908321063", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908321063", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-003"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('3cded794-e572-48a0-b8cf-5681991b30eb', 'LBL-20260805085908321268', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908321268", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908321268", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-004"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('49cbb0a1-a4a9-4ff5-b164-64262c5e1009', 'LBL-20260805085908321453', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908321453", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908321453", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-005"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('6f6b6fe6-5474-4e5d-9cf9-01a38ff5292b', 'LBL-20260805085908321636', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908321636", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908321636", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-006"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('f8f3ec79-28f6-4938-93c9-a928275b6525', 'LBL-20260805085908321829', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908321829", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908321829", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-007"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('cfdc785a-2286-46b6-abca-a9ae6962e917', 'LBL-20260805085908322063', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908322063", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908322063", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-008"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('bbd91ae8-bb64-4a31-90c0-a91057d25e36', 'LBL-20260805085908322268', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908322268", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908322268", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-009"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('806ab0b3-9e6b-46b7-a406-1e9620aecfee', 'LBL-20260805085908322455', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, 1.000, 'UNIT', 1, '2026-08-05 14:29:08.320163+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805085908322455", "document_no": "GRN-123321", "line_no": 10, "material_code": "MAT-GLOVES-L", "material_name": "Work Gloves - Large", "serial_no": "SN-GRN-123321-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805085908322455", "qr_value": "MAT-GLOVES-L|SN-GRN-123321-10-010"}', '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_labels VALUES ('9848a38b-fe3a-4d20-aa68-8f4454abd9a2', 'LBL-20260805094638803205', '512145ed-c76e-44b5-8706-5cd3e7d58c60', 'e1b6e19b-f0ce-4ab7-b1eb-3db156bceb63', NULL, '6c8965d3-df4c-4e32-867b-b2b3472150fd', '205b64cd-7d2b-4347-94eb-9cc35cbe3758', 10.000, 'EA', 1, '2026-08-05 15:16:38.80318+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805094638803205", "document_no": "GR2030", "line_no": 10, "material_code": "MAT-LB-12V", "material_name": "Lithium Battery 12V", "serial_no": null, "is_serial_managed": false, "printer_name": null, "label_technology": "RFID", "print_format": "BARCODE_ONLY", "label_width_mm": 100.0, "label_height_mm": 50.0, "barcode_value": "LBL-20260805094638803205", "qr_value": "MAT-LB-12V"}', '2026-08-05 15:16:38.777121+05:30', '2026-08-05 15:16:38.777121+05:30');
INSERT INTO public.warehouse_labels VALUES ('3a94a6e4-d74f-4638-8f32-4f7ebeb797e5', 'LBL-20260805125835013876', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835013876", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-001", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835013876", "qr_value": "MAT-CB-10|SN-GR-103-10-001"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('5fa3b21b-cdfe-4437-8fc3-16e2446e1e6a', 'LBL-20260805125835014607', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835014607", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-002", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835014607", "qr_value": "MAT-CB-10|SN-GR-103-10-002"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('4332166d-dbf8-45d0-9889-bde9075e86f0', 'LBL-20260805125835014827', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835014827", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-003", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835014827", "qr_value": "MAT-CB-10|SN-GR-103-10-003"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('82f0085e-df40-4524-9343-24e3c2ef5954', 'LBL-20260805125835014976', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835014976", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-004", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835014976", "qr_value": "MAT-CB-10|SN-GR-103-10-004"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('8b353e0d-a58c-420f-a2c2-42c24b231b53', 'LBL-20260805125835015096', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835015096", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-005", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835015096", "qr_value": "MAT-CB-10|SN-GR-103-10-005"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('3fc6d798-d009-48af-9368-e92b0b0a81e4', 'LBL-20260805125835015208', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835015208", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-006", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835015208", "qr_value": "MAT-CB-10|SN-GR-103-10-006"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('f460266d-3484-413f-ba66-6c8e41e58e39', 'LBL-20260805125835015327', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835015327", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-007", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835015327", "qr_value": "MAT-CB-10|SN-GR-103-10-007"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('e74c737c-2624-4637-b73f-97e6fedb1826', 'LBL-20260805125835015440', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835015440", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-008", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835015440", "qr_value": "MAT-CB-10|SN-GR-103-10-008"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('c03255cc-65cc-4bb3-9cea-ecdc14af8d9c', 'LBL-20260805125835015572', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835015572", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-009", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835015572", "qr_value": "MAT-CB-10|SN-GR-103-10-009"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_labels VALUES ('268586e6-15ca-4d5c-be1e-f0a65bd10f90', 'LBL-20260805125835015690', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 1.000, 'BOX', 1, '2026-08-05 18:28:35.013849+05:30', 4, NULL, 'ACTIVE', '{"label_no": "LBL-20260805125835015690", "document_no": "GR-103", "line_no": 10, "material_code": "MAT-CB-10", "material_name": "Corrugated Box 10x10x10", "serial_no": "SN-GR-103-10-010", "is_serial_managed": true, "printer_name": null, "label_technology": "RFID", "print_format": "QR_ONLY", "label_width_mm": 50.0, "label_height_mm": 26.0, "barcode_value": "LBL-20260805125835015690", "qr_value": "MAT-CB-10|SN-GR-103-10-010"}', '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');


--
-- Data for Name: warehouse_order_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_order_items VALUES ('52678649-73a1-4f4a-9b1d-b4e8bf32f705', '82df93ff-2863-4159-8890-e1ada72a065b', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 10.000, 10.000, 0.000, 0.000, 'UNIT', NULL, '2026-07-21 14:41:02.145691+05:30', '2026-07-21 16:25:49.274329+05:30');
INSERT INTO public.warehouse_order_items VALUES ('ffa11aee-f8c3-492a-8197-49f7eb66ecc7', '046ee4b4-193b-4113-b507-55b759e7e1aa', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', 20.000, 20.000, 0.000, 0.000, 'PR', NULL, '2026-07-23 14:54:40.737207+05:30', '2026-07-23 14:56:19.234601+05:30');
INSERT INTO public.warehouse_order_items VALUES ('a598ef4c-be24-4784-bef8-1cda8753c6d5', '2fb47800-030c-46b5-bc7d-52a68c820fc3', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-28 13:12:29.89826+05:30', '2026-07-28 13:12:29.89826+05:30');
INSERT INTO public.warehouse_order_items VALUES ('ae635081-990e-4b8e-912e-7a63e9bde3af', '914f16c5-e02d-4774-9cca-2f0a01eea354', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-30 18:23:57.934465+05:30', '2026-07-30 18:23:57.934465+05:30');
INSERT INTO public.warehouse_order_items VALUES ('7e13ec52-39ad-4ebb-877f-5af4cdafd4e0', '8331a49b-9af5-4a50-bd58-11624166a608', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 50.000, 50.000, 0.000, 0.000, 'UNIT', NULL, '2026-07-30 18:26:09.981204+05:30', '2026-07-30 18:29:17.842199+05:30');
INSERT INTO public.warehouse_order_items VALUES ('62d861d0-8e16-4e2c-bb68-ebe534fbd711', '6866a99b-00d8-429f-b9f5-8624f25dd74e', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 20.000, 20.000, 0.000, 0.000, 'UNIT', NULL, '2026-07-30 18:30:01.075567+05:30', '2026-07-30 18:32:44.170186+05:30');
INSERT INTO public.warehouse_order_items VALUES ('fe81eac3-1b01-44dc-95ea-05255b02af5c', 'c1cf9375-2125-46ee-a214-de1d4fc2c184', 10, '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', 10.000, 0.000, 0.000, 10.000, 'PR', NULL, '2026-07-31 02:20:33.732345+05:30', '2026-07-31 02:20:33.732345+05:30');
INSERT INTO public.warehouse_order_items VALUES ('b1d7d141-dbb9-4244-8a7b-b839c9f1ad49', '4b45f85a-b944-4c64-b01f-8c363cf9d4c8', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 04:44:01.561094+05:30', '2026-07-31 04:44:01.561094+05:30');
INSERT INTO public.warehouse_order_items VALUES ('df6e613a-033a-41d0-b2af-e3396ef07390', '4fbc8f2c-13cc-46b0-bf4b-73218cbc9787', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 50.000, 0.000, 0.000, 50.000, 'PR', NULL, '2026-07-31 10:15:51.867614+05:30', '2026-07-31 10:15:51.867614+05:30');
INSERT INTO public.warehouse_order_items VALUES ('65be178d-0d3d-4478-8ccf-1b59523166d3', '3d4172d7-f225-4094-b649-fa36212ace63', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 10:17:21.405984+05:30', '2026-07-31 10:17:21.405984+05:30');
INSERT INTO public.warehouse_order_items VALUES ('1336693a-fcfb-45fc-ad6e-9f54c9eff0a8', 'bfec9cf4-994f-4b85-a799-076c08d1f257', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 13:57:15.241902+05:30', '2026-07-31 13:57:15.241902+05:30');
INSERT INTO public.warehouse_order_items VALUES ('c8028dc8-71f4-42be-9d69-c079b837916c', '101c403d-fe55-48e2-8104-842acc8ecc81', 10, '075d6ada-35be-4538-938b-014afd7fb91f', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 13:57:17.489522+05:30', '2026-07-31 13:57:17.489522+05:30');
INSERT INTO public.warehouse_order_items VALUES ('0898d00e-5662-4060-b23f-0d99f97b5575', 'ae8a9567-1906-4487-8988-26d42d962828', 10, 'ad4982b7-3e25-4372-bf26-66420471fa41', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 13:58:13.522666+05:30', '2026-07-31 13:58:13.522666+05:30');
INSERT INTO public.warehouse_order_items VALUES ('3698a6d8-d7a1-4f57-b5c1-6592efed3c66', '18e8dc2f-09fc-485e-ae3d-3592ea8b2780', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 14:54:11.610406+05:30', '2026-07-31 14:54:11.610406+05:30');
INSERT INTO public.warehouse_order_items VALUES ('9f4667b9-f0bc-4a7e-bf21-78b8b6d5a39e', 'efaa770f-6f08-4f48-8f59-dcc579013e69', 10, '73105cfe-3d2e-4c6f-9adb-1dbbe070de28', 10.000, 0.000, 0.000, 10.000, 'PC', NULL, '2026-07-31 14:54:43.859382+05:30', '2026-07-31 14:54:43.859382+05:30');
INSERT INTO public.warehouse_order_items VALUES ('648fb9c6-db2e-4009-80ea-5c6241d43916', 'd41a2cd9-0937-4f6f-9b6c-529a198b7edb', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', 10.000, 10.000, 0.000, 0.000, 'PR', NULL, '2026-08-03 17:16:35.410985+05:30', '2026-08-03 17:17:05.517569+05:30');


--
-- Data for Name: warehouse_orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_orders VALUES ('82df93ff-2863-4159-8890-e1ada72a065b', '90021', '2026-07-21', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'WORK ORDER  FOR CORRUGATED BOX 10X10X10', 'CLOSED', 'MANUAL', 'ok', true, '2026-07-21 14:41:02.145691+05:30', '2026-07-21 16:25:49.274329+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('046ee4b4-193b-4113-b507-55b759e7e1aa', '1707', '2026-07-23', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OK', 'CLOSED', 'MANUAL', 'OK', true, '2026-07-23 14:54:40.737207+05:30', '2026-07-23 14:56:19.234601+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('2fb47800-030c-46b5-bc7d-52a68c820fc3', 'ORD1002', '2026-07-28', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'FIFO', 'OPEN', 'MANUAL', 'FIFO', true, '2026-07-28 13:12:29.89826+05:30', '2026-07-28 13:12:29.89826+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('914f16c5-e02d-4774-9cca-2f0a01eea354', 'WMSD-ORD-0001', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-30 18:23:57.934465+05:30', '2026-07-30 18:23:57.934465+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('8331a49b-9af5-4a50-bd58-11624166a608', 'WMSD-ORD-0002', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'CLOSED', 'MANUAL', NULL, true, '2026-07-30 18:26:09.981204+05:30', '2026-07-30 18:29:17.842199+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('6866a99b-00d8-429f-b9f5-8624f25dd74e', 'WMSD-ORD-0003', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OK', 'CLOSED', 'MANUAL', 'OK', true, '2026-07-30 18:30:01.075567+05:30', '2026-07-30 18:32:44.170186+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('c1cf9375-2125-46ee-a214-de1d4fc2c184', 'WMSD-ORD-0004', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'WH', 'OPEN', 'MANUAL', 'WH', true, '2026-07-31 02:20:33.732345+05:30', '2026-07-31 02:20:33.732345+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('4b45f85a-b944-4c64-b01f-8c363cf9d4c8', 'WMSD-ORD-0005', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OPP', 'OPEN', 'MANUAL', 'oppp', true, '2026-07-31 04:44:01.561094+05:30', '2026-07-31 04:44:01.561094+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('4fbc8f2c-13cc-46b0-bf4b-73218cbc9787', 'WMSD-ORD-0006', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OK', 'OPEN', 'MANUAL', 'test order', true, '2026-07-31 10:15:51.867614+05:30', '2026-07-31 10:15:51.867614+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('3d4172d7-f225-4094-b649-fa36212ace63', 'WMSD-ORD-0007', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'RT', 'OPEN', 'MANUAL', 'uy', true, '2026-07-31 10:17:21.405984+05:30', '2026-07-31 10:17:21.405984+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('bfec9cf4-994f-4b85-a799-076c08d1f257', 'WMSD-ORD-0008', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-31 13:57:15.241902+05:30', '2026-07-31 13:57:15.241902+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('101c403d-fe55-48e2-8104-842acc8ecc81', 'WMSD-ORD-0009', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-31 13:57:17.489522+05:30', '2026-07-31 13:57:17.489522+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('ae8a9567-1906-4487-8988-26d42d962828', 'WMSD-ORD-0010', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-31 13:58:13.522666+05:30', '2026-07-31 13:58:13.522666+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('18e8dc2f-09fc-485e-ae3d-3592ea8b2780', 'WMSD-ORD-0011', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-31 14:54:11.610406+05:30', '2026-07-31 14:54:11.610406+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('efaa770f-6f08-4f48-8f59-dcc579013e69', 'WMSD-ORD-0012', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-31 14:54:43.859382+05:30', '2026-07-31 14:54:43.859382+05:30', 'ISSUE');
INSERT INTO public.warehouse_orders VALUES ('d41a2cd9-0937-4f6f-9b6c-529a198b7edb', 'WMSD-ORD-0013', '2026-08-03', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'P', 'CLOSED', 'MANUAL', 'P', true, '2026-08-03 17:16:35.410985+05:30', '2026-08-03 17:17:05.517569+05:30', 'ISSUE');


--
-- Data for Name: warehouse_reservation_items; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_reservation_items VALUES ('e8b51d3d-f985-42a5-81b5-befb56d758db', 'd863ccd8-be29-4b3c-8f3c-1b0dadbd0f35', 10, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', 10.000, 10.000, 0.000, 0.000, 'L', NULL, '2026-07-21 16:26:47.421344+05:30', '2026-07-21 16:34:23.850727+05:30');
INSERT INTO public.warehouse_reservation_items VALUES ('7539060b-672a-4d57-8afd-b60c8a718145', '1c9d5bc6-5b89-49a5-bb4a-821ce264e9c4', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-30 18:34:33.811092+05:30', '2026-07-30 18:34:33.811092+05:30');
INSERT INTO public.warehouse_reservation_items VALUES ('6f21a6c7-62cd-455b-ad74-771e2433690d', 'b6c9a211-3f1c-41ac-85cc-05108a5e5eaa', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 20.000, 10.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-30 18:33:20.028015+05:30', '2026-07-31 02:57:48.584677+05:30');
INSERT INTO public.warehouse_reservation_items VALUES ('74a15074-3c83-458e-974d-60447403ea32', '6469cd5a-eaa4-4ef1-959d-43c39866134a', 10, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 89.000, 0.000, 0.000, 89.000, 'PR', NULL, '2026-07-31 10:15:40.468909+05:30', '2026-07-31 10:15:40.468909+05:30');
INSERT INTO public.warehouse_reservation_items VALUES ('edefe692-eae6-4365-938d-cd07686bef4f', 'c8460dcd-e52d-4211-9acc-f78ed03455c1', 10, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', 10.000, 0.000, 0.000, 10.000, 'UNIT', NULL, '2026-07-31 10:16:43.158037+05:30', '2026-07-31 10:16:43.158037+05:30');
INSERT INTO public.warehouse_reservation_items VALUES ('7631af86-9125-472f-93c1-e85b69a06980', '47379cae-c904-4ad3-b226-8a4d6f9c48f5', 10, '7f759cf9-8b21-4728-87dc-f09559c7097d', 10000.000, 9971.000, 0.000, 29.000, 'PR', NULL, '2026-08-05 16:10:17.956015+05:30', '2026-08-05 16:10:42.842585+05:30');


--
-- Data for Name: warehouse_reservations; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_reservations VALUES ('d863ccd8-be29-4b3c-8f3c-1b0dadbd0f35', 'WMSD-RES-0001', '2026-07-21', 13, NULL, 'K', 'CLOSED', 'MANUAL', 'fj', true, '2026-07-21 16:26:47.421344+05:30', '2026-07-21 16:34:23.850727+05:30', 'ISSUE');
INSERT INTO public.warehouse_reservations VALUES ('1c9d5bc6-5b89-49a5-bb4a-821ce264e9c4', 'WMSD-RES-0003', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'OPEN', 'MANUAL', NULL, true, '2026-07-30 18:34:33.811092+05:30', '2026-07-30 18:34:33.811092+05:30', 'ISSUE');
INSERT INTO public.warehouse_reservations VALUES ('b6c9a211-3f1c-41ac-85cc-05108a5e5eaa', 'WMSD-RES-0002', '2026-07-30', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, 'PARTIAL', 'MANUAL', NULL, true, '2026-07-30 18:33:20.028015+05:30', '2026-07-31 02:57:48.584677+05:30', 'ISSUE');
INSERT INTO public.warehouse_reservations VALUES ('6469cd5a-eaa4-4ef1-959d-43c39866134a', 'WMSD-RES-0004', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OK', 'OPEN', 'MANUAL', 'om', true, '2026-07-31 10:15:40.468909+05:30', '2026-07-31 10:15:40.468909+05:30', 'ISSUE');
INSERT INTO public.warehouse_reservations VALUES ('c8460dcd-e52d-4211-9acc-f78ed03455c1', 'RESV1002', '2026-07-31', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OK', 'OPEN', 'MANUAL', 'OK', true, '2026-07-31 10:16:43.158037+05:30', '2026-07-31 10:16:43.158037+05:30', 'ISSUE');
INSERT INTO public.warehouse_reservations VALUES ('47379cae-c904-4ad3-b226-8a4d6f9c48f5', 'WMSD-RES-0005', '2026-08-05', 13, 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'OK', 'PARTIAL', 'MANUAL', 'ok', true, '2026-08-05 16:10:17.956015+05:30', '2026-08-05 16:10:38.980881+05:30', 'ISSUE');


--
-- Data for Name: warehouse_task_scans; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_task_scans VALUES ('aafb4156-c1a3-4954-b1cc-9cf46208e09c', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'MATERIAL_QR', 'MAT-GLOVES-L', true, 'Material QR validated for MAT-GLOVES-L.', '2026-07-22 12:34:28.686587+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('b1b719ff-51cd-4175-9226-02b9ed40906b', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'BIN-A2-2-04', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-22 12:34:29.753581+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('00a5036e-8327-456e-a025-27ed44d7cb34', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'MATERIAL_QR', 'MAT-GLOVES-L', true, 'Material QR validated for MAT-GLOVES-L.', '2026-07-22 12:44:06.876168+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('cf43d8fe-dd91-4300-a200-5a80f49b1bd3', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'SHUBH-BIN9001', true, 'Bin validated', '2026-07-22 12:44:53.729252+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('7da96076-c9d6-4c7c-a4fc-bfb6e4d0978c', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'SHUBH-BIN9001', true, 'Bin validated', '2026-07-22 12:44:54.503695+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('bf4805a1-de7a-4f60-b1ee-274591e4db9a', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'SHUBH-BIN9001', true, 'Bin validated', '2026-07-22 12:44:54.750203+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('de1f4f2b-9c0e-46b6-9a9f-c95468e5c745', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'SHUBH-BIN9001', true, 'Bin validated', '2026-07-22 12:44:54.925098+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('727107e3-46d5-43d3-a2b9-bed77f8dd690', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'SHUBH-BIN9001', true, 'Bin validated', '2026-07-22 12:44:55.128983+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('d3d1817e-3bb1-4697-bb10-1253abe3cd23', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'BIN', 'SHUBH-BIN9001', true, 'Bin validated', '2026-07-22 12:44:55.326705+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('f7008e7c-2659-46d8-814d-7b63d7dd60dc', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-22 13:04:10.102838+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('203cb0ac-2960-4e18-8fe7-ae4a69730b49', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'BIN', 'BIN-A2-2-01', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-22 13:04:36.236576+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('699144a6-6f2a-401f-9ca0-5580694e5d95', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-22 13:05:36.728494+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('24b0100e-1f11-4c88-9213-5b492adaad54', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'BIN', 'BIN-223344-22', true, 'Bin validated', '2026-07-22 13:06:24.164105+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('5139709e-7e90-4909-8702-8aa815f5ba20', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-22 13:06:56.166404+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('be4071ec-e5e2-4453-9743-57a62bcfef00', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-24 14:44:39.084333+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('b4ab8cc1-2de7-4089-bbd0-27d53ae1f194', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 11:17:09.46333+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('70bea0f8-9937-4ad3-a49e-cd6792889a0d', '2d717568-1111-4911-bd75-5e7ab821b4c6', 'MATERIAL_QR', 'MAT-GLOVES-L', true, 'Material QR validated for MAT-GLOVES-L.', '2026-07-27 11:21:09.886873+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('19f02188-8ca1-4824-8b11-3938f63f3888', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 12:43:27.299645+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('07610bae-74e9-4fc3-b9a1-68c67026cdb9', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 16:04:32.650287+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('912a4c93-a58e-421c-972b-79be0deeeafd', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 16:05:26.45619+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('47097759-869a-46e4-ba2b-540e5c848d67', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 16:08:10.163485+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('d7773a0f-8e47-4616-9e40-6bb86aab1641', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'BIN', 'BIN-C1-2-04', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-27 17:20:37.149446+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('2cf4bed9-0bfd-409b-a007-8c7ecc352584', '137fbe4d-e8d9-4046-9184-75463b83b6da', 'BIN', 'BIN-A2-1-05', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-27 17:56:35.288947+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('1b3e719e-6115-44f1-a107-00638c3ab7f2', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'BIN', 'BIN-123332', true, 'Bin validated', '2026-07-27 18:22:48.136046+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('e6591356-5082-4dae-9f34-2e5d937ab10d', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'BIN', 'BIN-123332', true, 'Bin validated', '2026-07-27 18:22:49.011245+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('0da4ecf8-bcef-4aa1-9353-9cb8791e57eb', '3a405691-8e71-47de-bc0c-a8005f8969e0', 'BIN', 'BIN-123332', true, 'Bin validated', '2026-07-27 18:22:50.561703+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('be540457-14e1-44dc-859b-4150e91eaf46', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:25:11.593647+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('46a378a3-d44c-4bc2-9e8d-61ecb461d588', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:25:14.611217+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('d232b54a-3637-449d-b1c2-75430bb11b8b', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:25:15.600421+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('f72b5910-c2c2-4bbe-9e2c-e4019d5b5cc8', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:25:41.831574+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('cc1549d5-d555-40cf-ac08-be3e2cca1c6a', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:25:42.811311+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('bb4f0e98-00a5-47af-a487-d8dd9ab65417', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:26:09.272355+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('a91968dc-d881-46fe-afb1-e8f0c36b0354', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:26:13.594153+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('ca91186a-8369-471e-88a2-aa84f105a622', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:26:14.631913+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('09c8532a-9eae-4d72-b727-5fe0ca190f28', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:26:15.133149+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('e70c644b-2fe6-4bd5-9140-6bd6f1f42078', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:26:15.556056+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('e045f7ec-fb64-46ae-805c-08dbe5d56f4b', 'c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:26:15.773125+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('2b815ade-4ab7-420a-8fea-932ddf879bc2', '137fbe4d-e8d9-4046-9184-75463b83b6da', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:30:29.99535+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('a28d2efc-4b39-491e-90b8-0cec08d1f7ae', '137fbe4d-e8d9-4046-9184-75463b83b6da', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:30:30.993109+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('03909972-8a9a-4ee7-ae5a-a80ad5f5cad0', '137fbe4d-e8d9-4046-9184-75463b83b6da', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 18:30:44.574755+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('676c843b-4949-465c-8b72-e2901608fd71', '137fbe4d-e8d9-4046-9184-75463b83b6da', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-27 18:30:53.044731+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('01ee48da-2338-4204-b245-50929c106e18', '137fbe4d-e8d9-4046-9184-75463b83b6da', 'MATERIAL_QR', 'MAT-CB-10', true, 'Material QR validated for MAT-CB-10.', '2026-07-27 18:33:27.42235+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('9d38daad-b402-4d65-b3ad-f65273f12de6', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'MAT-CB-10', false, 'Scan the serial QR from the physical label for this GR line.', '2026-07-28 12:42:54.401434+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('66950490-110c-430e-9139-adfeb354acdf', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'SN-G002-10-001', false, 'Scan the serial QR from the physical label for this GR line.', '2026-07-28 12:44:56.619338+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('5041100b-deff-4898-8005-6f7a85a1a222', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'SN-G002-10-001', false, 'Scan the serial QR from the physical label for this GR line.', '2026-07-28 12:44:59.765324+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('dc2574e9-a207-404c-9f53-390526504872', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'SN-G002-10-001', false, 'Scan the serial QR from the physical label for this GR line.', '2026-07-28 12:45:44.949438+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('1a145934-b02c-476f-aefa-d65dea23a274', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'SN-G002-10-001', true, 'Serial ''SN-G002-10-001'' validated (1/10).', '2026-07-28 12:48:21.713704+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('fdf73ce2-81e1-4b1a-8b09-0670536ce17f', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-28 12:48:57.914919+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('5132c0a0-4e43-45da-af65-7f6e5d773f14', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'SN-G002-10-009', true, 'Serial ''SN-G002-10-009'' validated (2/10).', '2026-07-28 12:51:28.079473+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('55677d9a-e9d2-4b36-b798-9a684254eb59', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-28 12:51:34.797955+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('a4cc144d-1b39-4376-b6f5-d73e9494468d', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'SN-G002-10-004', true, 'Serial ''SN-G002-10-004'' validated (3/10).', '2026-07-28 12:52:41.828667+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('6c26afe3-9e74-42cf-8d9b-63c87c759bd6', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-28 12:52:44.765363+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('9ea1705f-dab7-4b29-a2e1-f9397fb990c5', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'MATERIAL_QR', 'MAT-002', true, 'Material QR validated for MAT-002.', '2026-07-30 18:21:51.870125+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('ba833460-dcfd-4609-90ae-f040d5c55b18', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-30 18:22:18.831374+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('f5ec3219-e0fa-45ea-aac7-381e9f8c077e', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'MATERIAL_QR', 'MAT-002', true, 'Material QR validated for MAT-002.', '2026-07-31 04:29:56.810504+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('115f710f-5de7-41fe-968a-619ca44d627c', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'MAT-CB-10', true, 'Serial ''MAT-CB-10'' validated (4/10).', '2026-07-31 04:57:54.955843+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('9fbcb323-37d2-4a2f-b2d2-cc3fc125f7b0', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 04:57:56.657743+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('8b005458-9b5b-4754-9496-a32990faf566', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 04:58:15.189399+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('d8fed964-e088-4987-89ce-3f7f54266969', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'SERIAL_QR', 'MAT-CB-10', true, 'Serial ''MAT-CB-10'' validated (1/11000).', '2026-07-31 04:58:54.116669+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('9fafc41b-d004-4b94-b3e5-18aed710d708', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 04:58:55.881948+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('d572c1a6-41da-4f0d-bb84-641c4bdcb40c', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 04:59:28.628907+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('459faa07-efb9-4243-a9ba-c252a27be349', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 04:59:30.477495+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('c414aeff-dd4c-4ab0-abb9-08751f82c5aa', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 04:59:41.265213+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('55dcc34f-c252-45c1-80e7-fdada7a7a8a5', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 05:00:00.210743+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('2079518e-4d09-40dc-b092-67292f60dec6', '87c4099f-88ca-4f28-aff3-989e0a41eb4c', 'MATERIAL_QR', 'MAT-001', true, 'Material QR validated for MAT-001.', '2026-07-31 05:01:04.52571+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('871ee704-782b-4dd8-b58d-41b89abe35e6', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 05:00:00.899781+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('7ee1c0c7-f09f-4fb1-96de-f00b83e7f0de', '112ca953-ff2a-4819-a9df-0387f9558dd7', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 05:00:11.376677+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('f0393dc9-8179-4af3-93bd-d4d1d781fc39', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 05:00:33.841017+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('42d542a6-1478-43f2-903b-8906ee187b5f', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 05:00:35.505605+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('1f6b6703-0ee4-43ab-85dc-7b2059caf106', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'MATERIAL_QR', 'MAT-002', true, 'Material QR validated for MAT-002.', '2026-07-31 10:23:38.045907+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('ca512200-804d-4c24-a171-4fd292b8a116', '03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 10:23:39.386924+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('02ce79e1-0e76-4270-889f-47db4268972a', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-07-31 10:23:56.142062+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('493bd75a-53bf-4c90-9799-9a1c8df1e778', 'be2c1faa-02a0-4205-a1c6-7d718098810f', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-07-31 10:24:00.653716+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('b3eb08fb-fbcf-4cd8-a1cc-36f396e4f0a1', '30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', 'SERIAL_QR', 'MAT-GLOVES-L', true, 'Serial ''MAT-GLOVES-L'' validated (1/10).', '2026-07-31 10:24:32.881127+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('1548f1b5-ae07-4a5b-85fa-84d3573b8ef4', '30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', 'BIN', 'BIN-A1-1-03', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-31 10:25:02.246863+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('51b0508f-5b78-4354-a84f-c5b545313f56', '30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', 'BIN', 'BIN-223344-22', true, 'Bin validated', '2026-07-31 10:25:32.783367+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('64380050-072c-496e-ad69-a64fc4cc715e', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'MATERIAL_QR', 'MAT-001', true, 'Material QR validated for MAT-001.', '2026-07-31 13:51:44.760035+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('1fce66da-56a9-4280-bdf2-54d8eab1fa8c', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'BIN', 'BIN-A1-1-01', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-31 13:51:46.088408+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('14c1a416-ec6e-43d4-bddd-6bedba4f14b6', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'MATERIAL_QR', 'MAT-001', true, 'Material QR validated for MAT-001.', '2026-07-31 13:52:18.186245+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('4ba88af8-67c0-41e2-8211-5ce1b39d5cca', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'BIN', 'BIN-A1-1-01', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-31 13:52:20.117999+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('77a44023-a870-47fc-84c8-2c7a3ed9a543', 'f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'BIN', 'BIN-A1-1-01', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-07-31 13:52:45.31511+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('ec68e1ef-2545-4b15-9398-fcced1741961', 'e7fe0166-037c-4132-b78e-4da8828d0548', 'MATERIAL_QR', 'MAT-001', true, 'Material QR validated for MAT-001.', '2026-07-31 13:56:35.614577+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('cb528d64-b7fd-46a3-b967-795c711c287c', 'e7fe0166-037c-4132-b78e-4da8828d0548', 'BIN', 'BIN-A1-1-01', true, 'Bin validated', '2026-07-31 13:56:37.723065+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('791b1661-053a-498e-8f9c-0f24ec451e0a', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'MAT-CB-10', true, 'Serial ''MAT-CB-10'' validated (1/10).', '2026-08-03 14:24:10.125609+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('00d38131-ff91-4fed-9d78-0a8c47529426', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-08-03 14:24:11.539936+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('4950e013-2b9d-42ef-8797-794c5fd58c94', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'MAT-CB-10', false, 'Serial ''MAT-CB-10'' is already scanned for this PutAway task.', '2026-08-03 14:24:20.689816+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('004215c1-9999-45ac-8e8f-bb269ae6571f', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-007', true, 'Serial ''SERIAL NO SN-GRSHU10-007'' validated (2/10).', '2026-08-04 18:46:08.514183+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('26c0fb93-672d-4e1e-a3db-072c9221f539', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-007', false, 'Serial ''SERIAL NO SN-GRSHU10-007'' is already scanned for this PutAway task.', '2026-08-04 18:46:10.075657+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('6b95fbe7-f9ac-4650-a3cf-6c50004e1ac6', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-007', false, 'Serial ''SERIAL NO SN-GRSHU10-007'' is already scanned for this PutAway task.', '2026-08-04 18:46:10.975983+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('caad92df-ea22-4a18-ae4e-3ae3515ef027', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-001', true, 'Serial ''SERIAL NO SN-GRSHU10-001'' validated (3/10).', '2026-08-04 18:46:20.337442+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('13fda6db-8595-4022-bde3-a10c41fdaac6', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-002', true, 'Serial ''SERIAL NO SN-GRSHU10-002'' validated (4/10).', '2026-08-04 18:46:28.786222+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('1d20f3ba-dcca-4b9b-aa93-72ce57f18b46', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-002', false, 'Serial ''SERIAL NO SN-GRSHU10-002'' is already scanned for this PutAway task.', '2026-08-04 18:46:30.264731+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('f7831e7e-8111-4929-9e37-4d424c95e58a', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-003', true, 'Serial ''SERIAL NO SN-GRSHU10-003'' validated (5/10).', '2026-08-04 18:46:33.541251+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('ffcddf66-da02-4974-8e63-f6f9c85a363a', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-004', true, 'Serial ''SERIAL NO SN-GRSHU10-004'' validated (6/10).', '2026-08-04 18:46:37.287515+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('8eef3a0d-4812-429d-a103-f1fe7ff8164b', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-005', true, 'Serial ''SERIAL NO SN-GRSHU10-005'' validated (7/10).', '2026-08-04 18:46:44.098382+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('0fbdfd3a-b444-497d-af68-7dfec505cbcd', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-006', true, 'Serial ''SERIAL NO SN-GRSHU10-006'' validated (8/10).', '2026-08-04 18:46:53.445879+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('171d1c0b-f99f-479b-93c6-16718bfe37ff', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-008', true, 'Serial ''SERIAL NO SN-GRSHU10-008'' validated (9/10).', '2026-08-04 18:46:57.93069+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('4d609991-138d-490e-8c60-2c05179ab900', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-009', true, 'Serial ''SERIAL NO SN-GRSHU10-009'' validated (10/10).', '2026-08-04 18:47:01.930901+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('81affe94-f65d-4eb1-9dee-ce3e606ef648', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-010', false, 'All 10 serial items have already been scanned.', '2026-08-04 18:47:33.979862+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('c42691f4-c2a9-468c-95e8-477f2a5fe227', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-002', false, 'Serial ''SERIAL NO SN-GRSHU10-002'' is already scanned for this PutAway task.', '2026-08-04 18:48:00.933231+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('14d7e99f-161e-4370-ac26-424392b7a530', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'SERIAL_QR', 'SERIAL NO SN-GRSHU10-010', false, 'All 10 serial items have already been scanned.', '2026-08-04 18:49:27.504768+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('d90cc737-9b4a-4a3d-ae24-33bb9486b711', '8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-08-04 18:49:34.014403+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('95d9ae83-bd32-410f-ba75-794c1d0cf5aa', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-001', true, 'Serial ''SN-GRN-123321-10-001'' validated (1/10).', '2026-08-05 14:30:24.446939+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('8330d5bd-9445-4fa7-8e21-53689fd3b97f', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-002', true, 'Serial ''SN-GRN-123321-10-002'' validated (2/10).', '2026-08-05 14:30:29.353094+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('586fb762-f064-48b7-aa07-ddcb4a97f123', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-003', true, 'Serial ''SN-GRN-123321-10-003'' validated (3/10).', '2026-08-05 14:30:35.688643+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('b1827065-31dc-48e7-a7f3-227d51a7b01e', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-004', true, 'Serial ''SN-GRN-123321-10-004'' validated (4/10).', '2026-08-05 14:30:39.640575+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('5225efc5-7750-4eb3-9f7a-abb4e968377f', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-005', true, 'Serial ''SN-GRN-123321-10-005'' validated (5/10).', '2026-08-05 14:30:43.2053+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('b3dfcbd0-3be4-4efa-88e5-9af7b8e81829', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-006', true, 'Serial ''SN-GRN-123321-10-006'' validated (6/10).', '2026-08-05 14:30:46.751795+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('abae5340-2ab3-418d-a85c-10e643b101c9', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-007', true, 'Serial ''SN-GRN-123321-10-007'' validated (7/10).', '2026-08-05 14:30:51.13961+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('8b120929-778d-43b4-a410-a6f47ab1aaa3', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-008', true, 'Serial ''SN-GRN-123321-10-008'' validated (8/10).', '2026-08-05 14:30:55.606967+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('dd852ce3-30cc-441e-8530-ed7f01939a06', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-009', true, 'Serial ''SN-GRN-123321-10-009'' validated (9/10).', '2026-08-05 14:30:58.936849+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('55b04e6a-faa2-4a89-8591-1ac8fc3a8f58', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-010', true, 'Serial ''SN-GRN-123321-10-010'' validated (10/10).', '2026-08-05 14:31:06.590344+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('4a3588ef-14d5-4a8e-a269-3f2cb801cb9b', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-010', false, 'Serial ''SN-GRN-123321-10-010'' is already scanned for this PutAway task.', '2026-08-05 14:31:14.343933+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('64749612-be2e-443a-90ff-f1ba4953666f', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-01', false, 'All 10 serial items have already been scanned.', '2026-08-05 14:33:54.988536+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('bf5f24ad-ad43-4ba4-85f3-ece8e9d0dea3', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-0', false, 'All 10 serial items have already been scanned.', '2026-08-05 14:34:00.020491+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('737cb160-829c-4c32-b94c-5bf95b307d03', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'SERIAL_QR', 'SN-GRN-123321-10-010', false, 'Serial ''SN-GRN-123321-10-010'' is already scanned for this PutAway task.', '2026-08-05 14:34:27.037315+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('97b8136f-3950-4467-a020-63522d1e5077', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'BIN', 'BIN-A2-2-03', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-08-05 14:34:55.954949+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('abf102d2-8e4b-4eb7-b93d-3d62d8148be5', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'BIN', 'BIN-A2-3-03', false, 'Destination bin must belong to the same warehouse as the selected GR.', '2026-08-05 14:35:49.856256+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('beadad17-bd03-4b0f-8416-51e0997563c3', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'BIN', 'BIN-1224444', true, 'Bin validated', '2026-08-05 14:36:36.943758+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('f73731ae-6c9a-4fb3-b68d-cebe12c2a3e4', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-08-05 14:37:13.684946+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('3c5d799f-92c5-4b1e-b1ee-edb8ba0a6106', 'c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'BIN', 'BIN-1112211', true, 'Bin validated', '2026-08-05 14:37:27.554632+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('07a7bcd2-d2fa-43af-90f1-3027802788c5', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-001', true, 'Serial ''SN-GR-103-10-001'' validated (1/10).', '2026-08-05 18:35:15.640713+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('45af5530-b08d-4994-91b0-c3bf64637c79', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-002', true, 'Serial ''SN-GR-103-10-002'' validated (2/10).', '2026-08-05 18:35:23.485815+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('43b181dc-6e64-41d4-a853-1c078e80cde2', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-003', true, 'Serial ''SN-GR-103-10-003'' validated (3/10).', '2026-08-05 18:35:29.769879+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('254560f3-04ee-43d4-ae49-53dcdb20ef62', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-004', true, 'Serial ''SN-GR-103-10-004'' validated (4/10).', '2026-08-05 18:35:32.904861+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('96e7821d-dd3c-4b27-beee-c3e05ddec706', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-005', true, 'Serial ''SN-GR-103-10-005'' validated (5/10).', '2026-08-05 18:35:36.65425+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('da0b5d5d-733b-40da-86c2-44a97c3724e7', '63724bda-5752-472b-b2f4-1298a7f41858', 'BIN', 'BIN-111222', true, 'Bin validated', '2026-08-05 18:36:22.310742+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('dcafd4e9-435a-4fff-a695-2254517e9e8b', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-005', false, 'Serial ''SN-GR-103-10-005'' is already scanned for this PutAway task.', '2026-08-05 18:36:33.513576+05:30', 4);
INSERT INTO public.warehouse_task_scans VALUES ('49e2cca9-64a4-40ec-8356-e6f31039605a', '63724bda-5752-472b-b2f4-1298a7f41858', 'SERIAL_QR', 'SN-GR-103-10-006', true, 'Serial ''SN-GR-103-10-006'' validated (6/10).', '2026-08-05 18:38:49.197023+05:30', 4);


--
-- Data for Name: warehouse_tasks; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouse_tasks VALUES ('6ad001d6-83e4-4422-b55b-cd6b82f26f2b', 'WHTASK-20260721091116296628', 'PICK', 'COMPLETED', 'b4f3444a-20f6-45f2-a59d-1c6aecbfd5de', 'bb8ade22-990d-4615-8fec-402512f317e9', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '6e5bc55a-0fba-4fa1-bbf6-e695a777ca0f', NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 10.000, 'UNIT', 4, 'MEDIUM', NULL, '2026-07-21 16:25:49.312049+05:30', 4, NULL, NULL, '2026-07-21 14:41:16.289579+05:30', '2026-07-21 16:25:49.274329+05:30');
INSERT INTO public.warehouse_tasks VALUES ('36f3613c-6ec2-43a3-af0b-abfb154384b6', 'WHTASK-20260721110406015564', 'PICK', 'COMPLETED', 'b2d955f0-d368-4317-bd25-9adecdb7fd0c', '75822652-2cf4-49b4-a5c2-38229ed9b05a', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'e3f4c3d9-22f1-4ff5-b0a8-7f4420c89688', NULL, 'bd83f158-04ae-4ff3-91b2-bf3dd34c3dda', NULL, NULL, 10.000, 10.000, 'L', 4, 'MEDIUM', NULL, '2026-07-21 16:34:23.885565+05:30', 4, NULL, NULL, '2026-07-21 16:34:06.008673+05:30', '2026-07-21 16:34:23.850727+05:30');
INSERT INTO public.warehouse_tasks VALUES ('112ca953-ff2a-4819-a9df-0387f9558dd7', 'WHTASK-20260722065741419938', 'PUTAWAY', 'OPEN', '40bd4e69-9507-4a62-ba71-9dd400954c6b', '21f0d823-ea79-4bd4-9019-8947b8c2eda9', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '951973d4-6520-400e-a539-46334e48305e', NULL, 11000.000, 0.000, 'EA', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-22 12:27:41.39549+05:30', '2026-07-22 12:27:41.39549+05:30');
INSERT INTO public.warehouse_tasks VALUES ('2d717568-1111-4911-bd75-5e7ab821b4c6', 'WHTASK-20260722070312991533', 'PUTAWAY', 'COMPLETED', 'e5350938-3537-48dd-916b-dd2dfa795fb5', 'a904efa8-20d0-4156-b39e-9d4ef090885e', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '77bdad10-42e3-4a8c-a22e-9961e1c77ef0', '7f759cf9-8b21-4728-87dc-f09559c7097d', 'd332db94-eacb-435e-a3db-d80ac6da3057', NULL, 10000.000, 10000.000, 'PR', 4, 'MEDIUM', NULL, '2026-07-22 12:44:56.397912+05:30', 4, NULL, NULL, '2026-07-22 12:33:12.967347+05:30', '2026-07-22 12:44:56.374335+05:30');
INSERT INTO public.warehouse_tasks VALUES ('3a405691-8e71-47de-bc0c-a8005f8969e0', 'WHTASK-20260722073342533143', 'PUTAWAY', 'COMPLETED', '8f6ee81a-6600-44e4-a593-66ece424e6d3', '77ed3025-8131-4076-8dd4-014db0c18b14', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '5aa1d370-ccea-4a49-8a11-6b8dffd63317', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', '7c90fed5-cf74-4871-9dd7-82a3ba28ba1d', 10.000, 10.000, 'EA', 4, 'MEDIUM', NULL, '2026-07-22 13:06:29.30304+05:30', 4, NULL, NULL, '2026-07-22 13:03:42.510731+05:30', '2026-07-22 13:06:29.27972+05:30');
INSERT INTO public.warehouse_tasks VALUES ('691d01c5-cfc6-4c10-862e-faf761602928', 'WHTASK-20260723050101773506', 'PUTAWAY', 'OPEN', '8f6ee81a-6600-44e4-a593-66ece424e6d3', 'e8f25227-7f42-499f-9899-2376c5115840', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '6c8965d3-df4c-4e32-867b-b2b3472150fd', 'a698337d-3b5b-4350-91a7-e2b0de4058c4', 'e9c17ec2-b866-4fe2-9c15-5fccbf0496fc', 20.000, 0.000, 'EA', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-23 10:31:01.742971+05:30', '2026-07-23 10:31:01.742971+05:30');
INSERT INTO public.warehouse_tasks VALUES ('e8d84619-7aec-47d9-a2e0-fc65a78ad0df', 'WHTASK-20260723092519651625', 'PICK', 'COMPLETED', '6587c3b5-54b5-4c86-bd75-71483dca7236', '9a66865e-08bc-4c15-ab4c-789889d21350', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'df2060a2-d7d2-4b4c-8709-70fe98d73aaa', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 20.000, 20.000, 'PR', 4, 'MEDIUM', NULL, '2026-07-23 14:56:19.261917+05:30', 4, NULL, NULL, '2026-07-23 14:55:19.643996+05:30', '2026-07-23 14:56:19.234601+05:30');
INSERT INTO public.warehouse_tasks VALUES ('c076c98e-9a5d-45e2-b7fe-1e4e9422b735', 'WHTASK-20260727125416411740', 'PUTAWAY', 'OPEN', 'a9bb7d37-4820-4d8a-808e-7c3d054bbf76', '9041dee2-f5d3-4ac8-96dd-1b3a3f8a2f39', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 1200.000, 0.000, 'PC', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-27 18:24:16.315995+05:30', '2026-07-27 18:24:16.315995+05:30');
INSERT INTO public.warehouse_tasks VALUES ('137fbe4d-e8d9-4046-9184-75463b83b6da', 'WHTASK-20260720084315570107', 'PUTAWAY', 'COMPLETED', '6b7f74bc-03aa-40a7-acb7-3c7466fe1c1f', 'f8677cf0-cb77-48ab-9f96-b3f17382809a', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 10.000, 'EA', NULL, 'MEDIUM', NULL, '2026-07-27 18:31:04.111938+05:30', 4, NULL, NULL, '2026-07-20 14:13:15.561041+05:30', '2026-07-27 18:31:04.075907+05:30');
INSERT INTO public.warehouse_tasks VALUES ('03b42447-5d05-4b32-8ebd-916527a2b5e4', 'WHTASK-20260728065950142125', 'PUTAWAY', 'OPEN', '283c721e-80e7-45aa-bc84-af0d11bdb9a0', '54067d47-dba9-47e6-ba66-7882d4e7a4de', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 0.000, 'EA', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-28 12:29:50.078869+05:30', '2026-07-28 12:29:50.078869+05:30');
INSERT INTO public.warehouse_tasks VALUES ('87c4099f-88ca-4f28-aff3-989e0a41eb4c', 'WHTASK-20260728070452850960', 'PUTAWAY', 'OPEN', 'a513150f-9be5-4395-b536-13fb6b375d83', '48e21cb3-7022-4509-874f-c074ba304e08', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', 'da107378-e7a8-4b1b-a320-7114f47975ae', 'c44aa0ae-6c9d-483c-b347-54af88dcf12c', 200.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-28 12:34:52.819997+05:30', '2026-07-28 12:34:52.819997+05:30');
INSERT INTO public.warehouse_tasks VALUES ('7bb41634-b1d9-493f-abde-26729d357a53', 'WHTASK-20260728070452861820', 'PUTAWAY', 'OPEN', 'a513150f-9be5-4395-b536-13fb6b375d83', 'ac50ae9d-9d33-436e-8a0c-fb54c0cc8dee', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', 'c2cc74bb-b041-4fd7-b41a-a18d0c6cbcd6', '4f01c551-cce7-4939-8e47-4e61b30f0af1', 75.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-28 12:34:52.819997+05:30', '2026-07-28 12:34:52.819997+05:30');
INSERT INTO public.warehouse_tasks VALUES ('03469a30-afcd-4e74-b8a0-ccc48867ddd1', 'WHTASK-20260730125131484868', 'PUTAWAY', 'COMPLETED', 'f4e5f9de-9123-4976-b91f-1e81b39fcd9a', '80f262c1-f2ba-46a2-a6aa-34961bf88d8f', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', '78b97b73-5a83-4f44-908e-cf73b986ebfa', '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 80.000, 80.000, 'UNIT', 4, 'MEDIUM', NULL, '2026-07-30 18:22:21.17499+05:30', 4, NULL, NULL, '2026-07-30 18:21:31.439191+05:30', '2026-07-30 18:22:21.151593+05:30');
INSERT INTO public.warehouse_tasks VALUES ('947ea859-877e-4788-8254-2d60d899da7e', 'WHTASK-20260730125421544226', 'PICK', 'OPEN', '08fa690e-5862-4dfa-a8e6-54352792b488', '0c9b5641-11f6-46f4-8dee-2ad9b7cefad4', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:24:21.536321+05:30', '2026-07-30 18:24:21.536321+05:30');
INSERT INTO public.warehouse_tasks VALUES ('2a442976-e783-4964-bf5c-a2bcfc05b254', 'WHTASK-20260730125421544766', 'PICK', 'OPEN', '08fa690e-5862-4dfa-a8e6-54352792b488', '0c9b5641-11f6-46f4-8dee-2ad9b7cefad4', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:24:21.536429+05:30', '2026-07-30 18:24:21.536429+05:30');
INSERT INTO public.warehouse_tasks VALUES ('1ccd2a6e-5fe7-42cf-a750-b322714406bb', 'WHTASK-20260730125909015774', 'PICK', 'OPEN', '9424679c-44ff-474e-ae47-42a245a31daf', '197a1f21-0ba0-418b-b1fb-6611402dd1b7', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 50.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:29:09.008455+05:30', '2026-07-30 18:29:09.008455+05:30');
INSERT INTO public.warehouse_tasks VALUES ('13c8367d-ae9f-4136-b28b-7add634fefa4', 'WHTASK-20260730125909016259', 'PICK', 'COMPLETED', '9424679c-44ff-474e-ae47-42a245a31daf', '197a1f21-0ba0-418b-b1fb-6611402dd1b7', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 50.000, 50.000, 'UNIT', 4, 'MEDIUM', NULL, '2026-07-30 18:29:17.860429+05:30', 4, NULL, NULL, '2026-07-30 18:29:09.008558+05:30', '2026-07-30 18:29:17.842199+05:30');
INSERT INTO public.warehouse_tasks VALUES ('479db480-1b07-4457-bf61-ce21d979aabe', 'WHTASK-20260730130120275443', 'PICK', 'OPEN', '0d80a1a9-084f-4818-873a-e011d5c78817', '095e8804-58d1-4d62-87d9-bff615bc87aa', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 20.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:31:20.267408+05:30', '2026-07-30 18:31:20.267408+05:30');
INSERT INTO public.warehouse_tasks VALUES ('f6b6c381-a11c-4148-b83a-857114b157e7', 'WHTASK-20260730130120275962', 'PICK', 'COMPLETED', '0d80a1a9-084f-4818-873a-e011d5c78817', '095e8804-58d1-4d62-87d9-bff615bc87aa', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, '6feb2811-abca-44eb-af03-4b3b9e67cbb1', 20.000, 20.000, 'UNIT', 4, 'MEDIUM', NULL, '2026-07-30 18:32:44.191692+05:30', 4, NULL, NULL, '2026-07-30 18:31:20.267518+05:30', '2026-07-30 18:32:44.170186+05:30');
INSERT INTO public.warehouse_tasks VALUES ('f6d11136-c9a0-43fc-a22a-be7588a34922', 'WHTASK-20260730130354235117', 'PICK', 'OPEN', 'fe1e461b-69ec-4009-b5f7-01237f326095', '199c7bad-41f9-4f40-a5cf-503e7c5e4e18', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 20.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:33:54.227264+05:30', '2026-07-30 18:33:54.227264+05:30');
INSERT INTO public.warehouse_tasks VALUES ('eddea9ec-94a7-4aa1-bf31-ccbe982af3d0', 'WHTASK-20260730130510430636', 'PICK', 'OPEN', 'a0d8412d-8029-45d0-b50d-04e34e815cb6', '1a3bad3e-f505-48af-9e69-0f5553368fff', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:35:10.423961+05:30', '2026-07-30 18:35:10.423961+05:30');
INSERT INTO public.warehouse_tasks VALUES ('524a7309-6e58-43b0-b132-a2bf1a88448b', 'WHTASK-20260730130510431079', 'PICK', 'OPEN', 'a0d8412d-8029-45d0-b50d-04e34e815cb6', '1a3bad3e-f505-48af-9e69-0f5553368fff', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-30 18:35:10.424056+05:30', '2026-07-30 18:35:10.424056+05:30');
INSERT INTO public.warehouse_tasks VALUES ('df3c0333-8bfe-49cd-b36a-67bab2f724b5', 'WHTASK-20260730205103360013', 'PICK', 'OPEN', 'd998f3ad-a274-461d-aee8-e34f5503e93e', 'b135823a-1842-4cce-a468-ff28116bc263', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 02:21:03.353164+05:30', '2026-07-31 02:21:03.353164+05:30');
INSERT INTO public.warehouse_tasks VALUES ('aaf81b36-6030-43af-a10a-1e48e94f86fb', 'WHTASK-20260730205103360481', 'PICK', 'OPEN', 'd998f3ad-a274-461d-aee8-e34f5503e93e', 'b135823a-1842-4cce-a468-ff28116bc263', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 02:21:03.353262+05:30', '2026-07-31 02:21:03.353262+05:30');
INSERT INTO public.warehouse_tasks VALUES ('5ca3f5a3-cc37-4ff9-b8b1-d10dd000aedf', 'WHTASK-20260730210812050504', 'PICK', 'OPEN', 'dc959d2c-f573-43d6-91a2-513dd84aa676', 'b41db350-95b8-41a9-ae5e-7a06d48d97f3', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', NULL, NULL, 10.000, 0.000, 'PR', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 02:38:12.042365+05:30', '2026-07-31 02:38:12.042365+05:30');
INSERT INTO public.warehouse_tasks VALUES ('143e0d92-6679-4cbd-9bd5-320ad880e55b', 'WHTASK-20260730210812051726', 'PICK', 'OPEN', 'dc959d2c-f573-43d6-91a2-513dd84aa676', 'b41db350-95b8-41a9-ae5e-7a06d48d97f3', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '7c04cca0-eab5-4bdc-a606-c5fcaf0a8c24', NULL, NULL, 10.000, 0.000, 'PR', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 02:38:12.042264+05:30', '2026-07-31 02:38:12.042264+05:30');
INSERT INTO public.warehouse_tasks VALUES ('97530018-5373-401d-bf45-66b003fcc02d', 'WHTASK-20260730130354235688', 'PICK', 'IN_PROGRESS', 'fe1e461b-69ec-4009-b5f7-01237f326095', '199c7bad-41f9-4f40-a5cf-503e7c5e4e18', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 20.000, 10.000, 'UNIT', 4, 'MEDIUM', NULL, '2026-07-31 02:57:48.618104+05:30', 4, NULL, NULL, '2026-07-30 18:33:54.227374+05:30', '2026-07-31 02:57:48.584677+05:30');
INSERT INTO public.warehouse_tasks VALUES ('be2c1faa-02a0-4205-a1c6-7d718098810f', 'WHTASK-20260728071234094796', 'PUTAWAY', 'IN_PROGRESS', 'a02191b4-3d1d-4323-940b-d61438d6d355', 'afd34211-e592-4829-8e52-36459a60c0a8', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, 'd3ea31c4-f506-404b-9237-689733a096ca', 10.000, 1.000, 'EA', 4, 'MEDIUM', NULL, '2026-07-31 04:57:58.811094+05:30', 4, NULL, NULL, '2026-07-28 12:42:34.034679+05:30', '2026-07-31 04:57:58.782537+05:30');
INSERT INTO public.warehouse_tasks VALUES ('9f244d15-ee34-4f57-8022-f96b5942f82c', 'WHTASK-20260731045215455829', 'PICK', 'OPEN', 'd8bd40ca-ec4e-484e-a358-ab49f5778525', '2ef606a5-7dbf-42c5-aa6c-afcde484f104', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 50.000, 0.000, 'PR', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 10:22:15.448974+05:30', '2026-07-31 10:22:15.448974+05:30');
INSERT INTO public.warehouse_tasks VALUES ('4868fb18-03cc-44d2-a060-e78216061c79', 'WHTASK-20260731045215456991', 'PICK', 'OPEN', 'd8bd40ca-ec4e-484e-a358-ab49f5778525', '2ef606a5-7dbf-42c5-aa6c-afcde484f104', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 50.000, 0.000, 'PR', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 10:22:15.449122+05:30', '2026-07-31 10:22:15.449122+05:30');
INSERT INTO public.warehouse_tasks VALUES ('30d4f0da-9c7c-4d8b-95d1-c2fddf98f39d', 'WHTASK-20260728065333078518', 'PUTAWAY', 'IN_PROGRESS', '5cd72485-64ea-4b8d-b901-83ee3eef2906', '8d21524c-545a-41c7-8bd7-1a2b85a88c5e', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '5aa1d370-ccea-4a49-8a11-6b8dffd63317', '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 10.000, 1.000, 'UNIT', 2, 'MEDIUM', NULL, '2026-07-31 10:25:34.806245+05:30', 4, NULL, NULL, '2026-07-28 12:23:33.045749+05:30', '2026-07-31 10:25:34.786153+05:30');
INSERT INTO public.warehouse_tasks VALUES ('f8c1f8b2-6f6c-4dc8-9e26-a217a4076bad', 'WHTASK-20260731082118382413', 'PUTAWAY', 'OPEN', 'e80baa19-e1a2-44e4-a7cd-02c829695497', '918310e4-c462-4bc6-a7f3-1e9c7c4535d7', '150d97b4-87e8-4f4d-bb26-75cb589881e6', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', 'bfeb7078-acff-4af1-a4bb-5bb6a056ab32', '7139042e-ed6c-49f3-a374-eff2cf2b9bef', 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 13:51:18.321028+05:30', '2026-07-31 13:51:18.321028+05:30');
INSERT INTO public.warehouse_tasks VALUES ('e7fe0166-037c-4132-b78e-4da8828d0548', 'WHTASK-20260731082625233930', 'PUTAWAY', 'OPEN', '92912368-55e8-4daf-b209-c2ad0e4bdff8', '6b1701cf-9c82-465f-a609-e7b4dc26a7f5', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', '3f492e96-77a0-4cdd-869b-0e874ac7ba1f', '37922de8-31fa-4ecc-ab68-75a32e6dc81b', 40.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 13:56:25.208397+05:30', '2026-07-31 13:56:25.208397+05:30');
INSERT INTO public.warehouse_tasks VALUES ('456548bc-8835-4d3d-a9e1-9ed93f9dff77', 'WHTASK-20260731082732482452', 'PICK', 'OPEN', '3569cc9e-dd5a-4685-9a55-e6fcf9f06068', 'ce9dbf86-4ee9-44c7-a2a4-28458d88c7d4', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 13:57:32.47583+05:30', '2026-07-31 13:57:32.47583+05:30');
INSERT INTO public.warehouse_tasks VALUES ('c4f13175-0e2f-486f-a1dc-78c89a7a72b6', 'WHTASK-20260731092417800994', 'PICK', 'OPEN', 'ce34379b-c2d9-4497-b12d-025b8c4bf823', '5c8d8974-cf40-4540-8400-b1aa409753de', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ad4982b7-3e25-4372-bf26-66420471fa41', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 14:54:17.794764+05:30', '2026-07-31 14:54:17.794764+05:30');
INSERT INTO public.warehouse_tasks VALUES ('381d3199-0b92-4f4a-9e85-0bbff752daec', 'WHTASK-20260731092448409427', 'PICK', 'OPEN', 'dffb5833-eae5-43b8-b693-def32a1a4fb7', '70513ea4-7e31-4e03-8ffe-5b285aa340d7', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ab5aefb3-16bf-4bd2-ba73-4258d4647289', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 14:54:48.40268+05:30', '2026-07-31 14:54:48.40268+05:30');
INSERT INTO public.warehouse_tasks VALUES ('2f1bafd0-c625-4a92-a31c-48bc10b05241', 'WHTASK-20260731115300447516', 'PICK', 'OPEN', '8a6a5bb4-9839-49b3-b824-86e1e5883cde', 'f6b7bb60-acac-4feb-a72e-dd0b56f32a39', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 17:23:00.439808+05:30', '2026-07-31 17:23:00.439808+05:30');
INSERT INTO public.warehouse_tasks VALUES ('ccc21f8f-c641-4fe7-8ca4-47d12d57eb62', 'WHTASK-20260731115300448776', 'PICK', 'OPEN', '8a6a5bb4-9839-49b3-b824-86e1e5883cde', 'f6b7bb60-acac-4feb-a72e-dd0b56f32a39', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '075d6ada-35be-4538-938b-014afd7fb91f', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-07-31 17:23:00.439727+05:30', '2026-07-31 17:23:00.439727+05:30');
INSERT INTO public.warehouse_tasks VALUES ('ab85c6ba-264e-43a7-b127-ca6dde0f3eff', 'WHTASK-20260803090133864269', 'PUTAWAY', 'OPEN', 'ef463ab4-e918-416a-8c91-c4b0a6e2a506', '451043ab-9f06-475f-a9db-e2851d93ff14', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 0.000, 'EA', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-08-03 14:31:33.820923+05:30', '2026-08-03 14:31:33.820923+05:30');
INSERT INTO public.warehouse_tasks VALUES ('b1c14fe0-b72a-4c0f-97d5-90a63a7ce8d3', 'WHTASK-20260803114539142733', 'PICK', 'OPEN', 'f8505a9f-fc84-45f8-a554-a83dcb7372d2', 'b88ce78c-aaff-4c26-8297-8f2dd1aaa56f', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '73105cfe-3d2e-4c6f-9adb-1dbbe070de28', NULL, NULL, 10.000, 0.000, 'PC', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-08-03 17:15:39.135481+05:30', '2026-08-03 17:15:39.135481+05:30');
INSERT INTO public.warehouse_tasks VALUES ('0ca22c9e-888c-48a2-b3aa-d3b4ff08dd69', 'WHTASK-20260803114641114367', 'PICK', 'COMPLETED', 'cb240618-3b14-4d97-a83a-8e4048606b7e', 'd0e48370-8469-4a69-a9de-5a67182e0901', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', '5038a6ad-7db8-4caf-a1ad-a2fddf3421b2', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 10.000, 10.000, 'PR', 4, 'MEDIUM', NULL, '2026-08-03 17:17:05.554092+05:30', 4, NULL, NULL, '2026-08-03 17:16:41.107422+05:30', '2026-08-03 17:17:05.517569+05:30');
INSERT INTO public.warehouse_tasks VALUES ('843f1caf-647a-43dd-9ade-6fac4d309f36', 'WHTASK-20260804131553169095', 'PUTAWAY', 'OPEN', '93d99075-c1d7-4033-9b12-25d6501081a7', '495d7e40-43cf-40ff-a353-9b840a940ea7', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 10.000, 0.000, 'PR', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-08-04 18:45:53.125824+05:30', '2026-08-04 18:45:53.125824+05:30');
INSERT INTO public.warehouse_tasks VALUES ('8e6f7efe-743e-4e65-883b-ee9b3013dd67', 'WHTASK-20260803085256090700', 'PUTAWAY', 'IN_PROGRESS', '97942ae0-80a7-4613-a32b-e0ae74213432', 'd804e408-5e65-4ce4-b9eb-ce5926f20c6d', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '0add029d-fb50-48cf-8f9b-385e8be18d88', 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', '7a1bcd37-de9b-4049-a6ae-05b326bf6644', '8d1d9535-af32-4ea5-b758-e1ab88c50559', 10.000, 1.000, 'BOX', 4, 'MEDIUM', NULL, '2026-08-04 18:47:36.652459+05:30', 4, NULL, NULL, '2026-08-03 14:22:56.019266+05:30', '2026-08-04 18:47:36.629278+05:30');
INSERT INTO public.warehouse_tasks VALUES ('c79df945-58d3-43f3-9f0f-8bc04b4d9915', 'WHTASK-20260805085908339209', 'PUTAWAY', 'OPEN', 'c5e71e2f-63bd-4157-8012-b934326fa7f7', 'c63df076-eb0f-4700-a831-1d5b24da9aa7', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 10.000, 0.000, 'UNIT', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-08-05 14:29:08.282413+05:30', '2026-08-05 14:29:08.282413+05:30');
INSERT INTO public.warehouse_tasks VALUES ('dca78126-8cc5-45b0-81be-31020cc999ca', 'WHTASK-20260805104023708752', 'PICK', 'IN_PROGRESS', 'a49344bd-8d02-449d-ac99-7ef5484d94ce', '6aaf9fc3-712f-4dca-b1e5-36340f72fb38', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', 'a63fd57a-cc42-4b34-9008-34709390c4ee', NULL, '7f759cf9-8b21-4728-87dc-f09559c7097d', NULL, NULL, 10000.000, 9971.000, 'PR', 4, 'MEDIUM', NULL, '2026-08-05 16:10:42.854302+05:30', 4, NULL, NULL, '2026-08-05 16:10:23.688145+05:30', '2026-08-05 16:10:42.842585+05:30');
INSERT INTO public.warehouse_tasks VALUES ('fd50d3aa-26db-473a-b255-202cb1f967d1', 'WHTASK-20260805125835033403', 'PUTAWAY', 'OPEN', '1358d762-5cc5-4984-a904-5c5d03324361', 'fa185030-7dfd-42f2-afa2-5d4f0c9e8b01', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, NULL, 'ec869ee5-481a-44ac-ae26-1aae55e50cd9', NULL, NULL, 10.000, 0.000, 'BOX', 4, 'MEDIUM', NULL, NULL, NULL, NULL, NULL, '2026-08-05 18:28:34.984628+05:30', '2026-08-05 18:28:34.984628+05:30');
INSERT INTO public.warehouse_tasks VALUES ('63724bda-5752-472b-b2f4-1298a7f41858', 'WHTASK-20260805094638813968', 'PUTAWAY', 'IN_PROGRESS', '512145ed-c76e-44b5-8706-5cd3e7d58c60', 'e1b6e19b-f0ce-4ab7-b1eb-3db156bceb63', 'a17dbae5-9456-4caa-8a73-8589f4d932e5', NULL, '2c9baf33-5443-424a-9c30-b52c7fd78da1', '6c8965d3-df4c-4e32-867b-b2b3472150fd', '205b64cd-7d2b-4347-94eb-9cc35cbe3758', NULL, 10.000, 5.000, 'EA', 4, 'MEDIUM', NULL, '2026-08-05 18:38:57.082613+05:30', 4, NULL, NULL, '2026-08-05 15:16:38.777121+05:30', '2026-08-05 18:38:57.050187+05:30');


--
-- Data for Name: warehouses; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.warehouses VALUES ('150d97b4-87e8-4f4d-bb26-75cb589881e6', 'WH-MAIN', 'Main Distribution Center', 'Primary fulfillment center', 1, true, '2026-07-15 16:28:55.114075+05:30', '2026-07-15 16:28:55.114075+05:30');
INSERT INTO public.warehouses VALUES ('a17dbae5-9456-4caa-8a73-8589f4d932e5', 'WH-COLD', 'Cold Storage Facility', 'Temperature controlled', 13, true, '2026-07-15 17:44:19.960396+05:30', '2026-07-15 17:44:19.960396+05:30');
INSERT INTO public.warehouses VALUES ('81c1a3c5-4830-474a-b409-60a50398cf7b', 'WARE', 'WQA', 'asss', 20, true, '2026-07-31 15:36:40.19903+05:30', '2026-07-31 15:36:40.19903+05:30');


--
-- Name: actual_location_masters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.actual_location_masters_id_seq', 1, false);


--
-- Name: approval_actions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.approval_actions_id_seq', 1, false);


--
-- Name: approval_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.approval_requests_id_seq', 1, false);


--
-- Name: approval_steps_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.approval_steps_id_seq', 1, false);


--
-- Name: approval_tasks_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.approval_tasks_id_seq', 1, false);


--
-- Name: approval_workflow_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.approval_workflow_mappings_id_seq', 1, false);


--
-- Name: approval_workflows_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.approval_workflows_id_seq', 1, false);


--
-- Name: asset_audit_events_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_audit_events_id_seq', 1, false);


--
-- Name: asset_categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_categories_id_seq', 5, true);


--
-- Name: asset_financial_information_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_financial_information_id_seq', 1, false);


--
-- Name: asset_import_batches_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_import_batches_id_seq', 1, false);


--
-- Name: asset_information_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_information_id_seq', 1, false);


--
-- Name: asset_inventory_information_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_inventory_information_id_seq', 1, false);


--
-- Name: asset_location_information_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_location_information_id_seq', 1, false);


--
-- Name: asset_master_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.asset_master_id_seq', 1, false);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 150, true);


--
-- Name: auth_policies_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.auth_policies_id_seq', 1, false);


--
-- Name: cost_center_masters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.cost_center_masters_id_seq', 1, false);


--
-- Name: email_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.email_logs_id_seq', 4, true);


--
-- Name: email_template_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.email_template_mappings_id_seq', 15, true);


--
-- Name: email_templates_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.email_templates_id_seq', 15, true);


--
-- Name: features_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.features_id_seq', 31, true);


--
-- Name: functional_location_masters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.functional_location_masters_id_seq', 1, false);


--
-- Name: mfa_challenges_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.mfa_challenges_id_seq', 1, false);


--
-- Name: mfa_setup_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.mfa_setup_tokens_id_seq', 1, false);


--
-- Name: org_units_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.org_units_id_seq', 23, true);


--
-- Name: password_reset_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.password_reset_tokens_id_seq', 1, true);


--
-- Name: permissions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.permissions_id_seq', 113, true);


--
-- Name: physical_order_audit_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.physical_order_audit_id_seq', 1, false);


--
-- Name: physical_order_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.physical_order_items_id_seq', 1, false);


--
-- Name: physical_orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.physical_orders_id_seq', 1, false);


--
-- Name: profit_center_masters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.profit_center_masters_id_seq', 1, false);


--
-- Name: rbac_audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.rbac_audit_logs_id_seq', 17, true);


--
-- Name: rbac_company_permission_versions_company_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.rbac_company_permission_versions_company_id_seq', 1, false);


--
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.roles_id_seq', 4, true);


--
-- Name: settings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.settings_id_seq', 19, true);


--
-- Name: tag_color_masters_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.tag_color_masters_id_seq', 8, true);


--
-- Name: task_audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.task_audit_logs_id_seq', 1, false);


--
-- Name: task_comments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.task_comments_id_seq', 1, false);


--
-- Name: user_mfa_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.user_mfa_id_seq', 1, false);


--
-- Name: user_org_units_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.user_org_units_id_seq', 15, true);


--
-- Name: user_sessions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.user_sessions_id_seq', 253, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 6, true);


--
-- Name: actual_location_masters actual_location_masters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.actual_location_masters
    ADD CONSTRAINT actual_location_masters_pkey PRIMARY KEY (id);


--
-- Name: alembic_version alembic_version_pkc; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alembic_version
    ADD CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num);


--
-- Name: approval_actions approval_actions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_actions
    ADD CONSTRAINT approval_actions_pkey PRIMARY KEY (id);


--
-- Name: approval_requests approval_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_requests
    ADD CONSTRAINT approval_requests_pkey PRIMARY KEY (id);


--
-- Name: approval_steps approval_steps_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_pkey PRIMARY KEY (id);


--
-- Name: approval_tasks approval_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT approval_tasks_pkey PRIMARY KEY (id);


--
-- Name: approval_workflow_mappings approval_workflow_mappings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflow_mappings
    ADD CONSTRAINT approval_workflow_mappings_pkey PRIMARY KEY (id);


--
-- Name: approval_workflows approval_workflows_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_pkey PRIMARY KEY (id);


--
-- Name: asset_audit_events asset_audit_events_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_audit_events
    ADD CONSTRAINT asset_audit_events_pkey PRIMARY KEY (id);


--
-- Name: asset_categories asset_categories_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_categories
    ADD CONSTRAINT asset_categories_code_key UNIQUE (code);


--
-- Name: asset_categories asset_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_categories
    ADD CONSTRAINT asset_categories_pkey PRIMARY KEY (id);


--
-- Name: asset_financial_information asset_financial_information_asset_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_financial_information
    ADD CONSTRAINT asset_financial_information_asset_id_key UNIQUE (asset_id);


--
-- Name: asset_financial_information asset_financial_information_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_financial_information
    ADD CONSTRAINT asset_financial_information_pkey PRIMARY KEY (id);


--
-- Name: asset_import_batches asset_import_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_import_batches
    ADD CONSTRAINT asset_import_batches_pkey PRIMARY KEY (id);


--
-- Name: asset_information asset_information_asset_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_information
    ADD CONSTRAINT asset_information_asset_id_key UNIQUE (asset_id);


--
-- Name: asset_information asset_information_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_information
    ADD CONSTRAINT asset_information_pkey PRIMARY KEY (id);


--
-- Name: asset_inventory_information asset_inventory_information_asset_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_inventory_information
    ADD CONSTRAINT asset_inventory_information_asset_id_key UNIQUE (asset_id);


--
-- Name: asset_inventory_information asset_inventory_information_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_inventory_information
    ADD CONSTRAINT asset_inventory_information_pkey PRIMARY KEY (id);


--
-- Name: asset_location_information asset_location_information_asset_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_location_information
    ADD CONSTRAINT asset_location_information_asset_id_key UNIQUE (asset_id);


--
-- Name: asset_location_information asset_location_information_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_location_information
    ADD CONSTRAINT asset_location_information_pkey PRIMARY KEY (id);


--
-- Name: asset_master asset_master_asset_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_asset_code_key UNIQUE (asset_code);


--
-- Name: asset_master asset_master_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_pkey PRIMARY KEY (id);


--
-- Name: asset_master asset_master_rfid_code_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_rfid_code_key UNIQUE (rfid_code);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: auth_policies auth_policies_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_policies
    ADD CONSTRAINT auth_policies_pkey PRIMARY KEY (id);


--
-- Name: bins bins_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bins
    ADD CONSTRAINT bins_pkey PRIMARY KEY (id);


--
-- Name: cost_center_masters cost_center_masters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cost_center_masters
    ADD CONSTRAINT cost_center_masters_pkey PRIMARY KEY (id);


--
-- Name: email_logs email_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_logs
    ADD CONSTRAINT email_logs_pkey PRIMARY KEY (id);


--
-- Name: email_template_mappings email_template_mappings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_template_mappings
    ADD CONSTRAINT email_template_mappings_pkey PRIMARY KEY (id);


--
-- Name: email_templates email_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_templates
    ADD CONSTRAINT email_templates_pkey PRIMARY KEY (id);


--
-- Name: features features_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.features
    ADD CONSTRAINT features_pkey PRIMARY KEY (id);


--
-- Name: functional_location_masters functional_location_masters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.functional_location_masters
    ADD CONSTRAINT functional_location_masters_pkey PRIMARY KEY (id);


--
-- Name: inventory_quants inventory_quants_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_pkey PRIMARY KEY (id);


--
-- Name: inventory_transactions inventory_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_pkey PRIMARY KEY (id);


--
-- Name: material_batches material_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_batches
    ADD CONSTRAINT material_batches_pkey PRIMARY KEY (id);


--
-- Name: materials materials_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT materials_pkey PRIMARY KEY (id);


--
-- Name: mfa_challenges mfa_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_challenges
    ADD CONSTRAINT mfa_challenges_pkey PRIMARY KEY (id);


--
-- Name: mfa_challenges mfa_challenges_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_challenges
    ADD CONSTRAINT mfa_challenges_token_hash_key UNIQUE (token_hash);


--
-- Name: mfa_setup_tokens mfa_setup_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_setup_tokens
    ADD CONSTRAINT mfa_setup_tokens_pkey PRIMARY KEY (id);


--
-- Name: mfa_setup_tokens mfa_setup_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_setup_tokens
    ADD CONSTRAINT mfa_setup_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: movement_types movement_types_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movement_types
    ADD CONSTRAINT movement_types_pkey PRIMARY KEY (id);


--
-- Name: org_units org_units_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.org_units
    ADD CONSTRAINT org_units_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);


--
-- Name: password_reset_tokens password_reset_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: physical_inventory_documents physical_inventory_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_documents
    ADD CONSTRAINT physical_inventory_documents_pkey PRIMARY KEY (id);


--
-- Name: physical_inventory_items physical_inventory_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_pkey PRIMARY KEY (id);


--
-- Name: physical_order_audit physical_order_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_audit
    ADD CONSTRAINT physical_order_audit_pkey PRIMARY KEY (id);


--
-- Name: physical_order_items physical_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_items
    ADD CONSTRAINT physical_order_items_pkey PRIMARY KEY (id);


--
-- Name: physical_orders physical_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_pkey PRIMARY KEY (id);


--
-- Name: profit_center_masters profit_center_masters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profit_center_masters
    ADD CONSTRAINT profit_center_masters_pkey PRIMARY KEY (id);


--
-- Name: purchase_order_items purchase_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);


--
-- Name: racks racks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.racks
    ADD CONSTRAINT racks_pkey PRIMARY KEY (id);


--
-- Name: rbac_audit_logs rbac_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_audit_logs
    ADD CONSTRAINT rbac_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: rbac_company_permission_versions rbac_company_permission_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_company_permission_versions
    ADD CONSTRAINT rbac_company_permission_versions_pkey PRIMARY KEY (company_id);


--
-- Name: rbac_user_permission_versions rbac_user_permission_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_user_permission_versions
    ADD CONSTRAINT rbac_user_permission_versions_pkey PRIMARY KEY (user_id);


--
-- Name: role_org_units role_org_units_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.role_org_units
    ADD CONSTRAINT role_org_units_pkey PRIMARY KEY (role_id, org_unit_id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: settings settings_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);


--
-- Name: storage_locations storage_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_locations
    ADD CONSTRAINT storage_locations_pkey PRIMARY KEY (id);


--
-- Name: storage_units storage_units_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_units
    ADD CONSTRAINT storage_units_pkey PRIMARY KEY (id);


--
-- Name: suppliers suppliers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);


--
-- Name: tag_color_masters tag_color_masters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tag_color_masters
    ADD CONSTRAINT tag_color_masters_pkey PRIMARY KEY (id);


--
-- Name: task_audit_logs task_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_audit_logs
    ADD CONSTRAINT task_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: task_comments task_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_comments
    ADD CONSTRAINT task_comments_pkey PRIMARY KEY (id);


--
-- Name: actual_location_masters uq_actual_location_masters_fl_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.actual_location_masters
    ADD CONSTRAINT uq_actual_location_masters_fl_code UNIQUE (functional_location_id, code);


--
-- Name: approval_requests uq_approval_requests_entity_status; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_requests
    ADD CONSTRAINT uq_approval_requests_entity_status UNIQUE (entity_type, entity_id, status);


--
-- Name: approval_steps uq_approval_steps_workflow_step_order; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT uq_approval_steps_workflow_step_order UNIQUE (workflow_id, step_order);


--
-- Name: approval_workflows uq_approval_workflows_entity_type_name; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT uq_approval_workflows_entity_type_name UNIQUE (entity_type, name);


--
-- Name: auth_policies uq_auth_policies_company_id; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_policies
    ADD CONSTRAINT uq_auth_policies_company_id UNIQUE (company_id);


--
-- Name: cost_center_masters uq_cost_center_masters_plant_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cost_center_masters
    ADD CONSTRAINT uq_cost_center_masters_plant_code UNIQUE (plant_id, code);


--
-- Name: email_template_mappings uq_email_template_mappings_event_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_template_mappings
    ADD CONSTRAINT uq_email_template_mappings_event_code UNIQUE (event_code);


--
-- Name: email_templates uq_email_templates_name; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_templates
    ADD CONSTRAINT uq_email_templates_name UNIQUE (name);


--
-- Name: features uq_features_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.features
    ADD CONSTRAINT uq_features_key UNIQUE (key);


--
-- Name: functional_location_masters uq_functional_location_masters_plant_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.functional_location_masters
    ADD CONSTRAINT uq_functional_location_masters_plant_code UNIQUE (plant_id, code);


--
-- Name: inventory_quants uq_inventory_quants_grain; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT uq_inventory_quants_grain UNIQUE (bin_id, material_id, batch_id, storage_unit_id, stock_category, special_stock_indicator);


--
-- Name: inventory_transactions uq_inventory_transactions_transaction_no; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT uq_inventory_transactions_transaction_no UNIQUE (transaction_no);


--
-- Name: material_batches uq_material_batches_material_batch; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_batches
    ADD CONSTRAINT uq_material_batches_material_batch UNIQUE (material_id, batch_code);


--
-- Name: materials uq_materials_material_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.materials
    ADD CONSTRAINT uq_materials_material_code UNIQUE (material_code);


--
-- Name: movement_types uq_movement_types_movement_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movement_types
    ADD CONSTRAINT uq_movement_types_movement_code UNIQUE (movement_code);


--
-- Name: org_units uq_org_units_type_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.org_units
    ADD CONSTRAINT uq_org_units_type_code UNIQUE (type, code);


--
-- Name: permissions uq_permissions_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT uq_permissions_code UNIQUE (code);


--
-- Name: permissions uq_permissions_feature_action; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT uq_permissions_feature_action UNIQUE (feature_id, action);


--
-- Name: physical_inventory_documents uq_physical_inventory_documents_pi_no; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_documents
    ADD CONSTRAINT uq_physical_inventory_documents_pi_no UNIQUE (pi_no);


--
-- Name: physical_order_items uq_physical_order_items_order_asset; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_items
    ADD CONSTRAINT uq_physical_order_items_order_asset UNIQUE (order_id, asset_id);


--
-- Name: physical_orders uq_physical_orders_order_number; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT uq_physical_orders_order_number UNIQUE (order_number);


--
-- Name: profit_center_masters uq_profit_center_masters_cc_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profit_center_masters
    ADD CONSTRAINT uq_profit_center_masters_cc_code UNIQUE (cost_center_id, code);


--
-- Name: purchase_order_items uq_purchase_order_items_order_line; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT uq_purchase_order_items_order_line UNIQUE (purchase_order_id, line_no);


--
-- Name: purchase_orders uq_purchase_orders_po_number; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT uq_purchase_orders_po_number UNIQUE (po_number);


--
-- Name: racks uq_rack_sl_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.racks
    ADD CONSTRAINT uq_rack_sl_code UNIQUE (storage_location_id, rack_code);


--
-- Name: roles uq_roles_name; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT uq_roles_name UNIQUE (name);


--
-- Name: settings uq_settings_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT uq_settings_key UNIQUE (key);


--
-- Name: storage_locations uq_storage_location_wh_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_locations
    ADD CONSTRAINT uq_storage_location_wh_code UNIQUE (warehouse_id, storage_location_code);


--
-- Name: storage_units uq_storage_units_su_no; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_units
    ADD CONSTRAINT uq_storage_units_su_no UNIQUE (su_no);


--
-- Name: suppliers uq_suppliers_supplier_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT uq_suppliers_supplier_code UNIQUE (supplier_code);


--
-- Name: tag_color_masters uq_tag_color_masters_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tag_color_masters
    ADD CONSTRAINT uq_tag_color_masters_code UNIQUE (code);


--
-- Name: user_mfa uq_user_mfa_user_id; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_mfa
    ADD CONSTRAINT uq_user_mfa_user_id UNIQUE (user_id);


--
-- Name: user_org_units uq_user_org_units_user_id; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_org_units
    ADD CONSTRAINT uq_user_org_units_user_id UNIQUE (user_id);


--
-- Name: user_sessions uq_user_sessions_refresh_jti; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT uq_user_sessions_refresh_jti UNIQUE (refresh_jti);


--
-- Name: users uq_users_username; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT uq_users_username UNIQUE (username);


--
-- Name: warehouse_document_items uq_warehouse_document_items_document_line; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT uq_warehouse_document_items_document_line UNIQUE (document_id, line_no);


--
-- Name: warehouse_documents uq_warehouse_documents_document_no; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT uq_warehouse_documents_document_no UNIQUE (document_no);


--
-- Name: warehouse_labels uq_warehouse_labels_label_no; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT uq_warehouse_labels_label_no UNIQUE (label_no);


--
-- Name: warehouse_order_items uq_warehouse_order_items_order_line; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_order_items
    ADD CONSTRAINT uq_warehouse_order_items_order_line UNIQUE (warehouse_order_id, line_no);


--
-- Name: warehouse_orders uq_warehouse_orders_order_number; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_orders
    ADD CONSTRAINT uq_warehouse_orders_order_number UNIQUE (order_number);


--
-- Name: warehouse_reservation_items uq_warehouse_reservation_items_line; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservation_items
    ADD CONSTRAINT uq_warehouse_reservation_items_line UNIQUE (warehouse_reservation_id, line_no);


--
-- Name: warehouse_reservations uq_warehouse_reservations_reservation_number; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservations
    ADD CONSTRAINT uq_warehouse_reservations_reservation_number UNIQUE (reservation_number);


--
-- Name: warehouse_tasks uq_warehouse_tasks_task_no; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT uq_warehouse_tasks_task_no UNIQUE (task_no);


--
-- Name: warehouses uq_warehouses_warehouse_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT uq_warehouses_warehouse_code UNIQUE (warehouse_code);


--
-- Name: user_mfa user_mfa_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_mfa
    ADD CONSTRAINT user_mfa_pkey PRIMARY KEY (id);


--
-- Name: user_org_units user_org_units_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_org_units
    ADD CONSTRAINT user_org_units_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (user_id, role_id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: warehouse_code_scan_history warehouse_code_scan_history_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_code_scan_history
    ADD CONSTRAINT warehouse_code_scan_history_pkey PRIMARY KEY (id);


--
-- Name: warehouse_document_items warehouse_document_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_pkey PRIMARY KEY (id);


--
-- Name: warehouse_documents warehouse_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT warehouse_documents_pkey PRIMARY KEY (id);


--
-- Name: warehouse_drafts warehouse_drafts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_drafts
    ADD CONSTRAINT warehouse_drafts_pkey PRIMARY KEY (id);


--
-- Name: warehouse_label_events warehouse_label_events_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_label_events
    ADD CONSTRAINT warehouse_label_events_pkey PRIMARY KEY (id);


--
-- Name: warehouse_labels warehouse_labels_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_pkey PRIMARY KEY (id);


--
-- Name: warehouse_order_items warehouse_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_order_items
    ADD CONSTRAINT warehouse_order_items_pkey PRIMARY KEY (id);


--
-- Name: warehouse_orders warehouse_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_orders
    ADD CONSTRAINT warehouse_orders_pkey PRIMARY KEY (id);


--
-- Name: warehouse_reservation_items warehouse_reservation_items_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservation_items
    ADD CONSTRAINT warehouse_reservation_items_pkey PRIMARY KEY (id);


--
-- Name: warehouse_reservations warehouse_reservations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservations
    ADD CONSTRAINT warehouse_reservations_pkey PRIMARY KEY (id);


--
-- Name: warehouse_task_scans warehouse_task_scans_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_task_scans
    ADD CONSTRAINT warehouse_task_scans_pkey PRIMARY KEY (id);


--
-- Name: warehouse_tasks warehouse_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_pkey PRIMARY KEY (id);


--
-- Name: warehouses warehouses_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT warehouses_pkey PRIMARY KEY (id);


--
-- Name: ix_actual_location_masters_functional_location_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_actual_location_masters_functional_location_id ON public.actual_location_masters USING btree (functional_location_id);


--
-- Name: ix_approval_actions_task_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_actions_task_id ON public.approval_actions USING btree (task_id);


--
-- Name: ix_approval_actions_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_actions_user_id ON public.approval_actions USING btree (user_id);


--
-- Name: ix_approval_requests_entity_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_requests_entity_id ON public.approval_requests USING btree (entity_id);


--
-- Name: ix_approval_requests_entity_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_requests_entity_type ON public.approval_requests USING btree (entity_type);


--
-- Name: ix_approval_requests_last_resubmitted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_requests_last_resubmitted_at ON public.approval_requests USING btree (last_resubmitted_at);


--
-- Name: ix_approval_requests_workflow_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_requests_workflow_id ON public.approval_requests USING btree (workflow_id);


--
-- Name: ix_approval_steps_workflow_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_steps_workflow_id ON public.approval_steps USING btree (workflow_id);


--
-- Name: ix_approval_tasks_assigned_role_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_assigned_role_id ON public.approval_tasks USING btree (assigned_role_id);


--
-- Name: ix_approval_tasks_assigned_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_assigned_user_id ON public.approval_tasks USING btree (assigned_user_id);


--
-- Name: ix_approval_tasks_assignee_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_assignee_status ON public.approval_tasks USING btree (assigned_to_user_id, status);


--
-- Name: ix_approval_tasks_due_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_due_date ON public.approval_tasks USING btree (due_date);


--
-- Name: ix_approval_tasks_priority; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_priority ON public.approval_tasks USING btree (priority);


--
-- Name: ix_approval_tasks_request_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_request_id ON public.approval_tasks USING btree (request_id);


--
-- Name: ix_approval_tasks_step_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_step_id ON public.approval_tasks USING btree (step_id);


--
-- Name: ix_approval_tasks_task_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_tasks_task_type ON public.approval_tasks USING btree (task_type);


--
-- Name: ix_approval_workflow_mappings_action_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_workflow_mappings_action_code ON public.approval_workflow_mappings USING btree (action_code);


--
-- Name: ix_approval_workflow_mappings_workflow_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_workflow_mappings_workflow_id ON public.approval_workflow_mappings USING btree (workflow_id);


--
-- Name: ix_approval_workflows_entity_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_approval_workflows_entity_type ON public.approval_workflows USING btree (entity_type);


--
-- Name: ix_asset_audit_asset_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_audit_asset_id ON public.asset_audit_events USING btree (asset_id);


--
-- Name: ix_asset_financial_cost_center; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_financial_cost_center ON public.asset_financial_information USING btree (cost_center);


--
-- Name: ix_asset_location_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_location_plant_id ON public.asset_location_information USING btree (plant_id);


--
-- Name: ix_asset_master_approval_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_master_approval_status ON public.asset_master USING btree (approval_status);


--
-- Name: ix_asset_master_asset_class; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_master_asset_class ON public.asset_master USING btree (asset_class);


--
-- Name: ix_asset_master_asset_name; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_master_asset_name ON public.asset_master USING btree (asset_name);


--
-- Name: ix_asset_master_deleted_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_master_deleted_at ON public.asset_master USING btree (deleted_at);


--
-- Name: ix_asset_master_lifecycle_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_master_lifecycle_status ON public.asset_master USING btree (lifecycle_status);


--
-- Name: ix_asset_master_tag_color_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_asset_master_tag_color_id ON public.asset_master USING btree (tag_color_id);


--
-- Name: ix_audit_logs_actor_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_audit_logs_actor_user_id ON public.audit_logs USING btree (actor_user_id);


--
-- Name: ix_audit_logs_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_audit_logs_created_at ON public.audit_logs USING btree (created_at);


--
-- Name: ix_auth_policies_company_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_auth_policies_company_id ON public.auth_policies USING btree (company_id);


--
-- Name: ix_bins_bin_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_bins_bin_code ON public.bins USING btree (bin_code);


--
-- Name: ix_bins_rack_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_bins_rack_id ON public.bins USING btree (rack_id);


--
-- Name: ix_bins_storage_location_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_bins_storage_location_id ON public.bins USING btree (storage_location_id);


--
-- Name: ix_cost_center_masters_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_cost_center_masters_plant_id ON public.cost_center_masters USING btree (plant_id);


--
-- Name: ix_email_logs_event_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_email_logs_event_code ON public.email_logs USING btree (event_code);


--
-- Name: ix_email_logs_to_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_email_logs_to_email ON public.email_logs USING btree (to_email);


--
-- Name: ix_email_template_mappings_event_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_email_template_mappings_event_code ON public.email_template_mappings USING btree (event_code);


--
-- Name: ix_email_template_mappings_template_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_email_template_mappings_template_id ON public.email_template_mappings USING btree (template_id);


--
-- Name: ix_email_templates_event_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_email_templates_event_code ON public.email_templates USING btree (event_code);


--
-- Name: ix_functional_location_masters_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_functional_location_masters_plant_id ON public.functional_location_masters USING btree (plant_id);


--
-- Name: ix_inventory_quants_batch_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_batch_id ON public.inventory_quants USING btree (batch_id);


--
-- Name: ix_inventory_quants_bin_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_bin_id ON public.inventory_quants USING btree (bin_id);


--
-- Name: ix_inventory_quants_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_material_id ON public.inventory_quants USING btree (material_id);


--
-- Name: ix_inventory_quants_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_plant_id ON public.inventory_quants USING btree (plant_id);


--
-- Name: ix_inventory_quants_storage_location_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_storage_location_id ON public.inventory_quants USING btree (storage_location_id);


--
-- Name: ix_inventory_quants_storage_unit_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_storage_unit_id ON public.inventory_quants USING btree (storage_unit_id);


--
-- Name: ix_inventory_quants_supplier_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_supplier_id ON public.inventory_quants USING btree (supplier_id);


--
-- Name: ix_inventory_quants_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_quants_warehouse_id ON public.inventory_quants USING btree (warehouse_id);


--
-- Name: ix_inventory_transactions_batch_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_batch_id ON public.inventory_transactions USING btree (batch_id);


--
-- Name: ix_inventory_transactions_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_material_id ON public.inventory_transactions USING btree (material_id);


--
-- Name: ix_inventory_transactions_movement_type_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_movement_type_id ON public.inventory_transactions USING btree (movement_type_id);


--
-- Name: ix_inventory_transactions_performed_by; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_performed_by ON public.inventory_transactions USING btree (performed_by);


--
-- Name: ix_inventory_transactions_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_plant_id ON public.inventory_transactions USING btree (plant_id);


--
-- Name: ix_inventory_transactions_transaction_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_transaction_no ON public.inventory_transactions USING btree (transaction_no);


--
-- Name: ix_inventory_transactions_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_inventory_transactions_warehouse_id ON public.inventory_transactions USING btree (warehouse_id);


--
-- Name: ix_material_batches_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_material_batches_material_id ON public.material_batches USING btree (material_id);


--
-- Name: ix_materials_material_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_materials_material_code ON public.materials USING btree (material_code);


--
-- Name: ix_mfa_challenges_expires_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_mfa_challenges_expires_at ON public.mfa_challenges USING btree (expires_at);


--
-- Name: ix_mfa_challenges_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_mfa_challenges_user_id ON public.mfa_challenges USING btree (user_id);


--
-- Name: ix_mfa_setup_tokens_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_mfa_setup_tokens_user_id ON public.mfa_setup_tokens USING btree (user_id);


--
-- Name: ix_movement_types_movement_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_movement_types_movement_code ON public.movement_types USING btree (movement_code);


--
-- Name: ix_password_reset_tokens_expires_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_password_reset_tokens_expires_at ON public.password_reset_tokens USING btree (expires_at);


--
-- Name: ix_password_reset_tokens_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_password_reset_tokens_user_id ON public.password_reset_tokens USING btree (user_id);


--
-- Name: ix_physical_inventory_documents_pi_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_inventory_documents_pi_no ON public.physical_inventory_documents USING btree (pi_no);


--
-- Name: ix_physical_inventory_items_bin_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_inventory_items_bin_id ON public.physical_inventory_items USING btree (bin_id);


--
-- Name: ix_physical_inventory_items_document_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_inventory_items_document_id ON public.physical_inventory_items USING btree (document_id);


--
-- Name: ix_physical_inventory_items_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_inventory_items_material_id ON public.physical_inventory_items USING btree (material_id);


--
-- Name: ix_physical_order_audit_order_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_order_audit_order_id ON public.physical_order_audit USING btree (order_id);


--
-- Name: ix_physical_order_items_asset_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_order_items_asset_id ON public.physical_order_items USING btree (asset_id);


--
-- Name: ix_physical_order_items_order_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_order_items_order_id ON public.physical_order_items USING btree (order_id);


--
-- Name: ix_physical_orders_assigned_to; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_orders_assigned_to ON public.physical_orders USING btree (assigned_to);


--
-- Name: ix_physical_orders_created_by; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_orders_created_by ON public.physical_orders USING btree (created_by);


--
-- Name: ix_physical_orders_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_orders_plant_id ON public.physical_orders USING btree (plant_id);


--
-- Name: ix_physical_orders_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_physical_orders_status ON public.physical_orders USING btree (status);


--
-- Name: ix_profit_center_masters_cost_center_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_profit_center_masters_cost_center_id ON public.profit_center_masters USING btree (cost_center_id);


--
-- Name: ix_purchase_order_items_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_order_items_material_id ON public.purchase_order_items USING btree (material_id);


--
-- Name: ix_purchase_order_items_purchase_order_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_order_items_purchase_order_id ON public.purchase_order_items USING btree (purchase_order_id);


--
-- Name: ix_purchase_orders_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_orders_plant_id ON public.purchase_orders USING btree (plant_id);


--
-- Name: ix_purchase_orders_po_number; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_orders_po_number ON public.purchase_orders USING btree (po_number);


--
-- Name: ix_purchase_orders_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_orders_status ON public.purchase_orders USING btree (status);


--
-- Name: ix_purchase_orders_supplier_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_orders_supplier_id ON public.purchase_orders USING btree (supplier_id);


--
-- Name: ix_purchase_orders_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_purchase_orders_warehouse_id ON public.purchase_orders USING btree (warehouse_id);


--
-- Name: ix_racks_rack_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_racks_rack_code ON public.racks USING btree (rack_code);


--
-- Name: ix_racks_storage_location_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_racks_storage_location_id ON public.racks USING btree (storage_location_id);


--
-- Name: ix_storage_locations_storage_location_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_storage_locations_storage_location_code ON public.storage_locations USING btree (storage_location_code);


--
-- Name: ix_storage_locations_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_storage_locations_warehouse_id ON public.storage_locations USING btree (warehouse_id);


--
-- Name: ix_storage_units_current_bin_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_storage_units_current_bin_id ON public.storage_units USING btree (current_bin_id);


--
-- Name: ix_storage_units_su_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_storage_units_su_no ON public.storage_units USING btree (su_no);


--
-- Name: ix_storage_units_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_storage_units_warehouse_id ON public.storage_units USING btree (warehouse_id);


--
-- Name: ix_suppliers_supplier_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_suppliers_supplier_code ON public.suppliers USING btree (supplier_code);


--
-- Name: ix_tag_color_masters_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_tag_color_masters_code ON public.tag_color_masters USING btree (code);


--
-- Name: ix_task_audit_logs_actor_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_task_audit_logs_actor_user_id ON public.task_audit_logs USING btree (actor_user_id);


--
-- Name: ix_task_audit_logs_task_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_task_audit_logs_task_id ON public.task_audit_logs USING btree (task_id);


--
-- Name: ix_task_comments_task_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_task_comments_task_id ON public.task_comments USING btree (task_id);


--
-- Name: ix_task_comments_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_task_comments_user_id ON public.task_comments USING btree (user_id);


--
-- Name: ix_user_mfa_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_user_mfa_user_id ON public.user_mfa USING btree (user_id);


--
-- Name: ix_user_org_units_org_unit_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_user_org_units_org_unit_id ON public.user_org_units USING btree (org_unit_id);


--
-- Name: ix_user_sessions_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_user_sessions_user_id ON public.user_sessions USING btree (user_id);


--
-- Name: ix_users_phone; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ix_users_phone ON public.users USING btree (phone);


--
-- Name: ix_users_username; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_users_username ON public.users USING btree (username);


--
-- Name: ix_warehouse_code_scan_history_document_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_code_scan_history_document_id ON public.warehouse_code_scan_history USING btree (document_id);


--
-- Name: ix_warehouse_code_scan_history_process_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_code_scan_history_process_type ON public.warehouse_code_scan_history USING btree (process_type);


--
-- Name: ix_warehouse_code_scan_history_scan_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_code_scan_history_scan_type ON public.warehouse_code_scan_history USING btree (scan_type);


--
-- Name: ix_warehouse_code_scan_history_scanned_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_code_scan_history_scanned_at ON public.warehouse_code_scan_history USING btree (scanned_at);


--
-- Name: ix_warehouse_code_scan_history_task_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_code_scan_history_task_id ON public.warehouse_code_scan_history USING btree (task_id);


--
-- Name: ix_warehouse_document_items_batch_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_document_items_batch_id ON public.warehouse_document_items USING btree (batch_id);


--
-- Name: ix_warehouse_document_items_document_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_document_items_document_id ON public.warehouse_document_items USING btree (document_id);


--
-- Name: ix_warehouse_document_items_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_document_items_material_id ON public.warehouse_document_items USING btree (material_id);


--
-- Name: ix_warehouse_document_items_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_document_items_status ON public.warehouse_document_items USING btree (status);


--
-- Name: ix_warehouse_document_items_storage_unit_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_document_items_storage_unit_id ON public.warehouse_document_items USING btree (storage_unit_id);


--
-- Name: ix_warehouse_documents_document_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_documents_document_no ON public.warehouse_documents USING btree (document_no);


--
-- Name: ix_warehouse_documents_document_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_documents_document_type ON public.warehouse_documents USING btree (document_type);


--
-- Name: ix_warehouse_documents_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_documents_status ON public.warehouse_documents USING btree (status);


--
-- Name: ix_warehouse_label_events_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_label_events_created_at ON public.warehouse_label_events USING btree (created_at);


--
-- Name: ix_warehouse_label_events_event_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_label_events_event_type ON public.warehouse_label_events USING btree (event_type);


--
-- Name: ix_warehouse_label_events_label_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_label_events_label_id ON public.warehouse_label_events USING btree (label_id);


--
-- Name: ix_warehouse_label_events_label_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_label_events_label_no ON public.warehouse_label_events USING btree (label_no);


--
-- Name: ix_warehouse_labels_document_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_labels_document_id ON public.warehouse_labels USING btree (document_id);


--
-- Name: ix_warehouse_labels_document_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_labels_document_item_id ON public.warehouse_labels USING btree (document_item_id);


--
-- Name: ix_warehouse_labels_label_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_labels_label_no ON public.warehouse_labels USING btree (label_no);


--
-- Name: ix_warehouse_order_items_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_order_items_material_id ON public.warehouse_order_items USING btree (material_id);


--
-- Name: ix_warehouse_order_items_warehouse_order_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_order_items_warehouse_order_id ON public.warehouse_order_items USING btree (warehouse_order_id);


--
-- Name: ix_warehouse_orders_external_reference_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_orders_external_reference_no ON public.warehouse_orders USING btree (external_reference_no);


--
-- Name: ix_warehouse_orders_order_number; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_orders_order_number ON public.warehouse_orders USING btree (order_number);


--
-- Name: ix_warehouse_orders_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_orders_plant_id ON public.warehouse_orders USING btree (plant_id);


--
-- Name: ix_warehouse_orders_process_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_orders_process_type ON public.warehouse_orders USING btree (process_type);


--
-- Name: ix_warehouse_orders_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_orders_status ON public.warehouse_orders USING btree (status);


--
-- Name: ix_warehouse_orders_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_orders_warehouse_id ON public.warehouse_orders USING btree (warehouse_id);


--
-- Name: ix_warehouse_reservation_items_material_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservation_items_material_id ON public.warehouse_reservation_items USING btree (material_id);


--
-- Name: ix_warehouse_reservation_items_warehouse_reservation_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservation_items_warehouse_reservation_id ON public.warehouse_reservation_items USING btree (warehouse_reservation_id);


--
-- Name: ix_warehouse_reservations_external_reference_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservations_external_reference_no ON public.warehouse_reservations USING btree (external_reference_no);


--
-- Name: ix_warehouse_reservations_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservations_plant_id ON public.warehouse_reservations USING btree (plant_id);


--
-- Name: ix_warehouse_reservations_process_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservations_process_type ON public.warehouse_reservations USING btree (process_type);


--
-- Name: ix_warehouse_reservations_reservation_number; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservations_reservation_number ON public.warehouse_reservations USING btree (reservation_number);


--
-- Name: ix_warehouse_reservations_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservations_status ON public.warehouse_reservations USING btree (status);


--
-- Name: ix_warehouse_reservations_warehouse_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_reservations_warehouse_id ON public.warehouse_reservations USING btree (warehouse_id);


--
-- Name: ix_warehouse_task_scans_task_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_task_scans_task_id ON public.warehouse_task_scans USING btree (task_id);


--
-- Name: ix_warehouse_tasks_document_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_tasks_document_id ON public.warehouse_tasks USING btree (document_id);


--
-- Name: ix_warehouse_tasks_document_item_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_tasks_document_item_id ON public.warehouse_tasks USING btree (document_item_id);


--
-- Name: ix_warehouse_tasks_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_tasks_status ON public.warehouse_tasks USING btree (status);


--
-- Name: ix_warehouse_tasks_task_no; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_tasks_task_no ON public.warehouse_tasks USING btree (task_no);


--
-- Name: ix_warehouse_tasks_task_type; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouse_tasks_task_type ON public.warehouse_tasks USING btree (task_type);


--
-- Name: ix_warehouses_plant_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouses_plant_id ON public.warehouses USING btree (plant_id);


--
-- Name: ix_warehouses_warehouse_code; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_warehouses_warehouse_code ON public.warehouses USING btree (warehouse_code);


--
-- Name: uq_approval_workflow_mappings_active_action; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX uq_approval_workflow_mappings_active_action ON public.approval_workflow_mappings USING btree (action_code) WHERE (is_active IS TRUE);


--
-- Name: uq_users_email_not_null; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX uq_users_email_not_null ON public.users USING btree (email) WHERE (email IS NOT NULL);


--
-- Name: actual_location_masters actual_location_masters_functional_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.actual_location_masters
    ADD CONSTRAINT actual_location_masters_functional_location_id_fkey FOREIGN KEY (functional_location_id) REFERENCES public.functional_location_masters(id) ON DELETE CASCADE;


--
-- Name: approval_actions approval_actions_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_actions
    ADD CONSTRAINT approval_actions_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.approval_tasks(id) ON DELETE CASCADE;


--
-- Name: approval_actions approval_actions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_actions
    ADD CONSTRAINT approval_actions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: approval_requests approval_requests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_requests
    ADD CONSTRAINT approval_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: approval_requests approval_requests_workflow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_requests
    ADD CONSTRAINT approval_requests_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.approval_workflows(id) ON DELETE RESTRICT;


--
-- Name: approval_steps approval_steps_approver_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_approver_role_id_fkey FOREIGN KEY (approver_role_id) REFERENCES public.roles(id) ON DELETE RESTRICT;


--
-- Name: approval_steps approval_steps_workflow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_steps
    ADD CONSTRAINT approval_steps_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.approval_workflows(id) ON DELETE CASCADE;


--
-- Name: approval_tasks approval_tasks_assigned_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT approval_tasks_assigned_user_id_fkey FOREIGN KEY (assigned_user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: approval_tasks approval_tasks_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT approval_tasks_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.approval_requests(id) ON DELETE CASCADE;


--
-- Name: approval_tasks approval_tasks_step_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT approval_tasks_step_id_fkey FOREIGN KEY (step_id) REFERENCES public.approval_steps(id) ON DELETE CASCADE;


--
-- Name: approval_workflow_mappings approval_workflow_mappings_workflow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflow_mappings
    ADD CONSTRAINT approval_workflow_mappings_workflow_id_fkey FOREIGN KEY (workflow_id) REFERENCES public.approval_workflows(id) ON DELETE CASCADE;


--
-- Name: approval_workflows approval_workflows_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_workflows
    ADD CONSTRAINT approval_workflows_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: asset_audit_events asset_audit_events_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_audit_events
    ADD CONSTRAINT asset_audit_events_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: asset_audit_events asset_audit_events_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_audit_events
    ADD CONSTRAINT asset_audit_events_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.asset_master(id) ON DELETE CASCADE;


--
-- Name: asset_financial_information asset_financial_information_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_financial_information
    ADD CONSTRAINT asset_financial_information_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.asset_master(id) ON DELETE CASCADE;


--
-- Name: asset_import_batches asset_import_batches_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_import_batches
    ADD CONSTRAINT asset_import_batches_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: asset_information asset_information_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_information
    ADD CONSTRAINT asset_information_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.asset_master(id) ON DELETE CASCADE;


--
-- Name: asset_inventory_information asset_inventory_information_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_inventory_information
    ADD CONSTRAINT asset_inventory_information_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.asset_master(id) ON DELETE CASCADE;


--
-- Name: asset_location_information asset_location_information_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_location_information
    ADD CONSTRAINT asset_location_information_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.asset_master(id) ON DELETE CASCADE;


--
-- Name: asset_location_information asset_location_information_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_location_information
    ADD CONSTRAINT asset_location_information_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE SET NULL;


--
-- Name: asset_master asset_master_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: asset_master asset_master_asset_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_asset_category_id_fkey FOREIGN KEY (asset_category_id) REFERENCES public.asset_categories(id) ON DELETE SET NULL;


--
-- Name: asset_master asset_master_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: asset_master asset_master_import_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_import_batch_id_fkey FOREIGN KEY (import_batch_id) REFERENCES public.asset_import_batches(id) ON DELETE SET NULL;


--
-- Name: asset_master asset_master_tag_color_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.asset_master
    ADD CONSTRAINT asset_master_tag_color_id_fkey FOREIGN KEY (tag_color_id) REFERENCES public.tag_color_masters(id) ON DELETE SET NULL;


--
-- Name: audit_logs audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: auth_policies auth_policies_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.auth_policies
    ADD CONSTRAINT auth_policies_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.org_units(id) ON DELETE CASCADE;


--
-- Name: bins bins_storage_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.bins
    ADD CONSTRAINT bins_storage_location_id_fkey FOREIGN KEY (storage_location_id) REFERENCES public.storage_locations(id) ON DELETE RESTRICT;


--
-- Name: email_template_mappings email_template_mappings_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.email_template_mappings
    ADD CONSTRAINT email_template_mappings_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.email_templates(id) ON DELETE CASCADE;


--
-- Name: approval_tasks fk_approval_tasks_assigned_role_id_roles; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT fk_approval_tasks_assigned_role_id_roles FOREIGN KEY (assigned_role_id) REFERENCES public.roles(id) ON DELETE RESTRICT;


--
-- Name: approval_tasks fk_approval_tasks_assigned_to_user_id_users; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT fk_approval_tasks_assigned_to_user_id_users FOREIGN KEY (assigned_to_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: approval_tasks fk_approval_tasks_created_by_users; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.approval_tasks
    ADD CONSTRAINT fk_approval_tasks_created_by_users FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: cost_center_masters fk_cost_center_masters_plant_id; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cost_center_masters
    ADD CONSTRAINT fk_cost_center_masters_plant_id FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE CASCADE;


--
-- Name: profit_center_masters fk_profit_center_masters_cost_center_id; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.profit_center_masters
    ADD CONSTRAINT fk_profit_center_masters_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES public.cost_center_masters(id) ON DELETE CASCADE;


--
-- Name: functional_location_masters functional_location_masters_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.functional_location_masters
    ADD CONSTRAINT functional_location_masters_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE CASCADE;


--
-- Name: inventory_quants inventory_quants_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.material_batches(id) ON DELETE RESTRICT;


--
-- Name: inventory_quants inventory_quants_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_bin_id_fkey FOREIGN KEY (bin_id) REFERENCES public.bins(id) ON DELETE RESTRICT;


--
-- Name: inventory_quants inventory_quants_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: inventory_quants inventory_quants_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: inventory_quants inventory_quants_storage_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_storage_location_id_fkey FOREIGN KEY (storage_location_id) REFERENCES public.storage_locations(id) ON DELETE RESTRICT;


--
-- Name: inventory_quants inventory_quants_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_storage_unit_id_fkey FOREIGN KEY (storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: inventory_quants inventory_quants_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE SET NULL;


--
-- Name: inventory_quants inventory_quants_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_quants
    ADD CONSTRAINT inventory_quants_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: inventory_transactions inventory_transactions_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.material_batches(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_from_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_from_bin_id_fkey FOREIGN KEY (from_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_from_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_from_storage_unit_id_fkey FOREIGN KEY (from_storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: inventory_transactions inventory_transactions_movement_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_movement_type_id_fkey FOREIGN KEY (movement_type_id) REFERENCES public.movement_types(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_performed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_performed_by_fkey FOREIGN KEY (performed_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: inventory_transactions inventory_transactions_to_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_to_bin_id_fkey FOREIGN KEY (to_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_to_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_to_storage_unit_id_fkey FOREIGN KEY (to_storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: inventory_transactions inventory_transactions_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.inventory_transactions
    ADD CONSTRAINT inventory_transactions_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: material_batches material_batches_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.material_batches
    ADD CONSTRAINT material_batches_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE CASCADE;


--
-- Name: mfa_challenges mfa_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_challenges
    ADD CONSTRAINT mfa_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: mfa_setup_tokens mfa_setup_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mfa_setup_tokens
    ADD CONSTRAINT mfa_setup_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: org_units org_units_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.org_units
    ADD CONSTRAINT org_units_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.org_units(id) ON DELETE SET NULL;


--
-- Name: password_reset_tokens password_reset_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: permissions permissions_feature_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_feature_id_fkey FOREIGN KEY (feature_id) REFERENCES public.features(id) ON DELETE CASCADE;


--
-- Name: physical_inventory_documents physical_inventory_documents_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_documents
    ADD CONSTRAINT physical_inventory_documents_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_inventory_documents physical_inventory_documents_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_documents
    ADD CONSTRAINT physical_inventory_documents_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: physical_inventory_documents physical_inventory_documents_verified_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_documents
    ADD CONSTRAINT physical_inventory_documents_verified_by_user_id_fkey FOREIGN KEY (verified_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_inventory_documents physical_inventory_documents_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_documents
    ADD CONSTRAINT physical_inventory_documents_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: physical_inventory_items physical_inventory_items_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.material_batches(id) ON DELETE SET NULL;


--
-- Name: physical_inventory_items physical_inventory_items_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_bin_id_fkey FOREIGN KEY (bin_id) REFERENCES public.bins(id) ON DELETE RESTRICT;


--
-- Name: physical_inventory_items physical_inventory_items_counted_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_counted_by_user_id_fkey FOREIGN KEY (counted_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_inventory_items physical_inventory_items_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.physical_inventory_documents(id) ON DELETE CASCADE;


--
-- Name: physical_inventory_items physical_inventory_items_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: physical_inventory_items physical_inventory_items_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_storage_unit_id_fkey FOREIGN KEY (storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: physical_inventory_items physical_inventory_items_verified_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_inventory_items
    ADD CONSTRAINT physical_inventory_items_verified_by_user_id_fkey FOREIGN KEY (verified_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_order_audit physical_order_audit_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_audit
    ADD CONSTRAINT physical_order_audit_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_order_audit physical_order_audit_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_audit
    ADD CONSTRAINT physical_order_audit_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.physical_orders(id) ON DELETE CASCADE;


--
-- Name: physical_order_items physical_order_items_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_items
    ADD CONSTRAINT physical_order_items_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.asset_master(id) ON DELETE CASCADE;


--
-- Name: physical_order_items physical_order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_items
    ADD CONSTRAINT physical_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.physical_orders(id) ON DELETE CASCADE;


--
-- Name: physical_order_items physical_order_items_verified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_order_items
    ADD CONSTRAINT physical_order_items_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_orders physical_orders_approval_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_approval_request_id_fkey FOREIGN KEY (approval_request_id) REFERENCES public.approval_requests(id) ON DELETE SET NULL;


--
-- Name: physical_orders physical_orders_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_orders physical_orders_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_orders physical_orders_cost_center_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_cost_center_id_fkey FOREIGN KEY (cost_center_id) REFERENCES public.cost_center_masters(id) ON DELETE RESTRICT;


--
-- Name: physical_orders physical_orders_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: physical_orders physical_orders_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: physical_orders physical_orders_started_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.physical_orders
    ADD CONSTRAINT physical_orders_started_by_fkey FOREIGN KEY (started_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: purchase_order_items purchase_order_items_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: purchase_order_items purchase_order_items_purchase_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_purchase_order_id_fkey FOREIGN KEY (purchase_order_id) REFERENCES public.purchase_orders(id) ON DELETE CASCADE;


--
-- Name: purchase_orders purchase_orders_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: purchase_orders purchase_orders_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE RESTRICT;


--
-- Name: purchase_orders purchase_orders_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: racks racks_storage_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.racks
    ADD CONSTRAINT racks_storage_location_id_fkey FOREIGN KEY (storage_location_id) REFERENCES public.storage_locations(id) ON DELETE RESTRICT;


--
-- Name: rbac_audit_logs rbac_audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_audit_logs
    ADD CONSTRAINT rbac_audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: rbac_user_permission_versions rbac_user_permission_versions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rbac_user_permission_versions
    ADD CONSTRAINT rbac_user_permission_versions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: role_org_units role_org_units_org_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.role_org_units
    ADD CONSTRAINT role_org_units_org_unit_id_fkey FOREIGN KEY (org_unit_id) REFERENCES public.org_units(id) ON DELETE CASCADE;


--
-- Name: role_org_units role_org_units_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.role_org_units
    ADD CONSTRAINT role_org_units_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: storage_locations storage_locations_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_locations
    ADD CONSTRAINT storage_locations_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: storage_units storage_units_current_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_units
    ADD CONSTRAINT storage_units_current_bin_id_fkey FOREIGN KEY (current_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: storage_units storage_units_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.storage_units
    ADD CONSTRAINT storage_units_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: task_audit_logs task_audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_audit_logs
    ADD CONSTRAINT task_audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: task_audit_logs task_audit_logs_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_audit_logs
    ADD CONSTRAINT task_audit_logs_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.approval_tasks(id) ON DELETE CASCADE;


--
-- Name: task_comments task_comments_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_comments
    ADD CONSTRAINT task_comments_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.approval_tasks(id) ON DELETE CASCADE;


--
-- Name: task_comments task_comments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.task_comments
    ADD CONSTRAINT task_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_mfa user_mfa_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_mfa
    ADD CONSTRAINT user_mfa_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_org_units user_org_units_org_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_org_units
    ADD CONSTRAINT user_org_units_org_unit_id_fkey FOREIGN KEY (org_unit_id) REFERENCES public.org_units(id) ON DELETE CASCADE;


--
-- Name: user_org_units user_org_units_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_org_units
    ADD CONSTRAINT user_org_units_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: warehouse_code_scan_history warehouse_code_scan_history_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_code_scan_history
    ADD CONSTRAINT warehouse_code_scan_history_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.warehouse_documents(id) ON DELETE SET NULL;


--
-- Name: warehouse_code_scan_history warehouse_code_scan_history_scanned_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_code_scan_history
    ADD CONSTRAINT warehouse_code_scan_history_scanned_by_user_id_fkey FOREIGN KEY (scanned_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_code_scan_history warehouse_code_scan_history_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_code_scan_history
    ADD CONSTRAINT warehouse_code_scan_history_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.warehouse_tasks(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.material_batches(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.warehouse_documents(id) ON DELETE CASCADE;


--
-- Name: warehouse_document_items warehouse_document_items_from_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_from_bin_id_fkey FOREIGN KEY (from_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_from_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_from_plant_id_fkey FOREIGN KEY (from_plant_id) REFERENCES public.org_units(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: warehouse_document_items warehouse_document_items_movement_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_movement_type_id_fkey FOREIGN KEY (movement_type_id) REFERENCES public.movement_types(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_storage_unit_id_fkey FOREIGN KEY (storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_to_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_to_bin_id_fkey FOREIGN KEY (to_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: warehouse_document_items warehouse_document_items_to_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_document_items
    ADD CONSTRAINT warehouse_document_items_to_plant_id_fkey FOREIGN KEY (to_plant_id) REFERENCES public.org_units(id) ON DELETE SET NULL;


--
-- Name: warehouse_documents warehouse_documents_approved_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT warehouse_documents_approved_by_user_id_fkey FOREIGN KEY (approved_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_documents warehouse_documents_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT warehouse_documents_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: warehouse_documents warehouse_documents_requested_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT warehouse_documents_requested_by_user_id_fkey FOREIGN KEY (requested_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_documents warehouse_documents_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT warehouse_documents_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE SET NULL;


--
-- Name: warehouse_documents warehouse_documents_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_documents
    ADD CONSTRAINT warehouse_documents_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: warehouse_drafts warehouse_drafts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_drafts
    ADD CONSTRAINT warehouse_drafts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: warehouse_drafts warehouse_drafts_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_drafts
    ADD CONSTRAINT warehouse_drafts_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: warehouse_label_events warehouse_label_events_created_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_label_events
    ADD CONSTRAINT warehouse_label_events_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_label_events warehouse_label_events_label_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_label_events
    ADD CONSTRAINT warehouse_label_events_label_id_fkey FOREIGN KEY (label_id) REFERENCES public.warehouse_labels(id) ON DELETE SET NULL;


--
-- Name: warehouse_labels warehouse_labels_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.material_batches(id) ON DELETE SET NULL;


--
-- Name: warehouse_labels warehouse_labels_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.warehouse_documents(id) ON DELETE SET NULL;


--
-- Name: warehouse_labels warehouse_labels_document_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_document_item_id_fkey FOREIGN KEY (document_item_id) REFERENCES public.warehouse_document_items(id) ON DELETE SET NULL;


--
-- Name: warehouse_labels warehouse_labels_last_printed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_last_printed_by_user_id_fkey FOREIGN KEY (last_printed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_labels warehouse_labels_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: warehouse_labels warehouse_labels_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_labels
    ADD CONSTRAINT warehouse_labels_storage_unit_id_fkey FOREIGN KEY (storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: warehouse_order_items warehouse_order_items_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_order_items
    ADD CONSTRAINT warehouse_order_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: warehouse_order_items warehouse_order_items_warehouse_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_order_items
    ADD CONSTRAINT warehouse_order_items_warehouse_order_id_fkey FOREIGN KEY (warehouse_order_id) REFERENCES public.warehouse_orders(id) ON DELETE CASCADE;


--
-- Name: warehouse_orders warehouse_orders_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_orders
    ADD CONSTRAINT warehouse_orders_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: warehouse_orders warehouse_orders_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_orders
    ADD CONSTRAINT warehouse_orders_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: warehouse_reservation_items warehouse_reservation_items_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservation_items
    ADD CONSTRAINT warehouse_reservation_items_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE RESTRICT;


--
-- Name: warehouse_reservation_items warehouse_reservation_items_warehouse_reservation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservation_items
    ADD CONSTRAINT warehouse_reservation_items_warehouse_reservation_id_fkey FOREIGN KEY (warehouse_reservation_id) REFERENCES public.warehouse_reservations(id) ON DELETE CASCADE;


--
-- Name: warehouse_reservations warehouse_reservations_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservations
    ADD CONSTRAINT warehouse_reservations_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: warehouse_reservations warehouse_reservations_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_reservations
    ADD CONSTRAINT warehouse_reservations_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: warehouse_task_scans warehouse_task_scans_scanned_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_task_scans
    ADD CONSTRAINT warehouse_task_scans_scanned_by_user_id_fkey FOREIGN KEY (scanned_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_task_scans warehouse_task_scans_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_task_scans
    ADD CONSTRAINT warehouse_task_scans_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.warehouse_tasks(id) ON DELETE CASCADE;


--
-- Name: warehouse_tasks warehouse_tasks_assigned_to_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_assigned_to_user_id_fkey FOREIGN KEY (assigned_to_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.material_batches(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_confirmed_by_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_confirmed_by_user_id_fkey FOREIGN KEY (confirmed_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.warehouse_documents(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_document_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_document_item_id_fkey FOREIGN KEY (document_item_id) REFERENCES public.warehouse_document_items(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_from_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_from_bin_id_fkey FOREIGN KEY (from_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_material_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_material_id_fkey FOREIGN KEY (material_id) REFERENCES public.materials(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_storage_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_storage_unit_id_fkey FOREIGN KEY (storage_unit_id) REFERENCES public.storage_units(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_to_bin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_to_bin_id_fkey FOREIGN KEY (to_bin_id) REFERENCES public.bins(id) ON DELETE SET NULL;


--
-- Name: warehouse_tasks warehouse_tasks_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouse_tasks
    ADD CONSTRAINT warehouse_tasks_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE SET NULL;


--
-- Name: warehouses warehouses_plant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT warehouses_plant_id_fkey FOREIGN KEY (plant_id) REFERENCES public.org_units(id) ON DELETE RESTRICT;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: postgres
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;
GRANT ALL ON SCHEMA public TO PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict lJke4St9CMeOKBa9VWvvoR9mkGryM0q1s3KRorQ564dg45uJLFiWf9DkSXRTHM6

