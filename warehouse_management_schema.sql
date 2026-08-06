--
-- PostgreSQL database dump
--

\restrict kzcJF0ZMuDrcg1ZI1JizucKSJVb6kt9s6sefpsnZyibNP2eTjHh507XafWpHzAV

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

\unrestrict kzcJF0ZMuDrcg1ZI1JizucKSJVb6kt9s6sefpsnZyibNP2eTjHh507XafWpHzAV

