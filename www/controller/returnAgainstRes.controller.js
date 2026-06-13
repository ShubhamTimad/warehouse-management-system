/*global datawedge:true*/
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/core/Fragment",
	"com/timad/internalwms/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox",
	"sap/ui/model/Filter",
	"sap/ui/model/json/JSONModel",
	"sap/ui/model/FilterOperator"
], function (Controller, Fragment, util, InstanceManager, MessageBox, Filter, JSONModel, FilterOperator) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.returnAgainstRes", {

		onInit: function () {
			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.getOwnerComponent().getRouter().getRoute("returnAgainstRes").attachPatternMatched(this.onRouteMatch, this);

		},

		onRouteMatch: function (oEvent) {
			this.ResArr = [];
			if (this.getView().byId("returnResIcontab").getSelectedKey() === "Return_List") {
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScanReturnAgainstRes").setVisible(false);

			}
			// this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({

			// 	ReservationItemsSet: [{
			// 		"BaseUnit": "EA",
			// 		"Batch": "IND-SPARE",
			// 		"Bin": "",
			// 		"CostCenDes": "",
			// 		"CostCenter": "",
			// 		"Customer": "",
			// 		"DelInd": false,
			// 		"FisInd": false,
			// 		"Flag": "true",
			// 		"GRNo": "",
			// 		"ItemText": "",
			// 		"Material": "1100000001",
			// 		"MaterialAndDesc": "1100000001-Packaging  Material Normal",
			// 		"MaterialName": " Packaging  Material Normal",
			// 		"MoveType": "202",
			// 		"OpenQuantity": "75.000",
			// 		"OrderID": "900265",
			// 		"Plant": "1001",
			// 		"RecordType": "",
			// 		"PostingDate": "",
			// 		"Reservation": "190021",
			// 		"ReservationItem": "0001",
			// 		"ResvnItmRequiredQtyInBaseUnit": "2",
			// 		"ResvnItmWithdrawnQtyInBaseUnit": "0",
			// 		"ReturnMsg": "",
			// 		"SalesOrder": "",
			// 		"ScanSUNo": "",
			// 		"SpecStockInd": "",
			// 		"StorageBin": "",
			// 		"StorageLocation": "SL01",
			// 		"ToNum": "0000000000",
			// 		"UserID": "P90008886",
			// 		"Vendor": "",
			// 		"WhsNo": "",
			// 		"items": [{
			// 			"AvailableStock": "50",
			// 			"Batch": "IND-SPARE",
			// 			"GrItem": "0001",
			// 			"GrNo": "5000000001",
			// 			"Material": "1100000001",
			// 			"MaterialDesc": "1100000001-Packaging  Material Normal",
			// 			"OpenTransQty": "0",
			// 			"Plant": "1001",
			// 			"QtyRemove": "0",
			// 			"RequirementNo": "100290",
			// 			"RequirementType": "K",
			// 			"SSInd": "",
			// 			"SUNo": "410000000201",
			// 			"SplStockNo": "",
			// 			"StockCat": "",
			// 			"StockPutaway": "0",
			// 			"StorageBin": "001-03-01",
			// 			"BinStorage": "001-03-01",
			// 			"StorageLocation": "FE07",
			// 			"StorageType": "GRO",
			// 			"StorageUnitType": "S1",
			// 			"TotalQty": "2",
			// 			"UoM": "EA",
			// 			"WhsNo": "FE7"
			// 		}, {
			// 			"AvailableStock": "50",
			// 			"Batch": "IND-SPARE",
			// 			"GrItem": "0001",
			// 			"GrNo": "5000000001",
			// 			"Material": "1100000001",
			// 			"MaterialDesc": "1100000001-Packaging  Material Normal",
			// 			"OpenTransQty": "0",
			// 			"Plant": "1001",
			// 			"QtyRemove": "0",
			// 			"RequirementNo": "100290",
			// 			"RequirementType": "K",
			// 			"SSInd": "",
			// 			"SUNo": "410000000202",
			// 			"SplStockNo": "",
			// 			"StockCat": "",
			// 			"StockPutaway": "0",
			// 			"StorageBin": "001-03-01",
			// 			"BinStorage": "001-03-02",
			// 			"StorageLocation": "FE07",
			// 			"StorageType": "GRO",
			// 			"StorageUnitType": "S1",
			// 			"TotalQty": "1",
			// 			"UoM": "EA",
			// 			"WhsNo": "FE7"
			// 		},
			// 		{
			// 			"AvailableStock": "50",
			// 			"Batch": "IND-SPARE",
			// 			"GrItem": "0001",
			// 			"GrNo": "5000000001",
			// 			"Material": "1100000001",
			// 			"MaterialDesc": "1100000001-Packaging  Material Normal",
			// 			"OpenTransQty": "0",
			// 			"Plant": "1001",
			// 			"QtyRemove": "0",
			// 			"RequirementNo": "100290",
			// 			"RequirementType": "K",
			// 			"SSInd": "",
			// 			"SUNo": "410000000203",
			// 			"SplStockNo": "",
			// 			"StockCat": "",
			// 			"StockPutaway": "0",
			// 			"StorageBin": "001-03-01",
			// 			"BinStorage": "001-03-03",
			// 			"StorageLocation": "FE07",
			// 			"StorageType": "GRO",
			// 			"StorageUnitType": "S1",
			// 			"TotalQty": "1",
			// 			"UoM": "EA",
			// 			"WhsNo": "FE7"
			// 		}]
			// 	}, {
			// 		"BaseUnit": "EA",
			// 		"Batch": "IND-SPARE",
			// 		"Bin": "",
			// 		"CostCenDes": "",
			// 		"CostCenter": "",
			// 		"Customer": "",
			// 		"DelInd": false,
			// 		"FisInd": false,
			// 		"GRNo": "",
			// 		"ItemText": "",
			// 		"Flag": "true",
			// 		"Material": "1000000001",
			// 		"MaterialAndDesc": "1000000001-Raw Material Normal",
			// 		"MaterialName": " Raw Material Normal",
			// 		"MoveType": "261",
			// 		"OpenQuantity": "25.000",
			// 		"OrderID": "900265",
			// 		"Plant": "1001",
			// 		"RecordType": "",
			// 		"PostingDate": "",
			// 		"Reservation": "190022",
			// 		"ReservationItem": "0001",
			// 		"ResvnItmRequiredQtyInBaseUnit": "2",
			// 		"ResvnItmWithdrawnQtyInBaseUnit": "0",
			// 		"ReturnMsg": "",
			// 		"SalesOrder": "",
			// 		"ScanSUNo": "",
			// 		"SpecStockInd": "",
			// 		"StorageBin": "",
			// 		"StorageLocation": "SL01",
			// 		"ToNum": "0000000000",
			// 		"UserID": "P90008886",
			// 		"Vendor": "",
			// 		"WhsNo": "",
			// 		"items": [{
			// 			"AvailableStock": "75",
			// 			"Batch": "IND-SPARE",
			// 			"GrItem": "0001",
			// 			"GrNo": "5000000002",
			// 			"Material": "1000000001",
			// 			"MaterialDesc": "1000000001-Raw Material Normal",
			// 			"OpenTransQty": "0",
			// 			"Plant": "1001",
			// 			"QtyRemove": "0",
			// 			"RequirementNo": "100290",
			// 			"RequirementType": "K",
			// 			"SSInd": "",
			// 			"SUNo": "410000000021",
			// 			"SplStockNo": "",
			// 			"StockCat": "",
			// 			"StockPutaway": "0",
			// 			"StorageBin": "001-01-01",
			// 			"BinStorage": "001-01-01",
			// 			"StorageLocation": "FE07",
			// 			"StorageType": "GRO",
			// 			"StorageUnitType": "S1",
			// 			"TotalQty": "2",
			// 			"UoM": "EA",
			// 			"WhsNo": "FE7"
			// 		}, {
			// 			"AvailableStock": "75",
			// 			"Batch": "IND-SPARE",
			// 			"GrItem": "0001",
			// 			"GrNo": "5000000002",
			// 			"Material": "1000000001",
			// 			"MaterialDesc": "1000000001-Raw Material Normal",
			// 			"OpenTransQty": "0",
			// 			"Plant": "1001",
			// 			"QtyRemove": "0",
			// 			"RequirementNo": "100290",
			// 			"RequirementType": "K",
			// 			"SSInd": "",
			// 			"SUNo": "410000000021",
			// 			"SplStockNo": "",
			// 			"StockCat": "",
			// 			"StockPutaway": "0",
			// 			"StorageBin": "001-01-01",
			// 			"BinStorage": "001-01-02",
			// 			"StorageLocation": "FE07",
			// 			"StorageType": "GRO",
			// 			"StorageUnitType": "S1",
			// 			"TotalQty": "1",
			// 			"UoM": "EA",
			// 			"WhsNo": "FE7"
			// 		},{
			// 			"AvailableStock": "75",
			// 			"Batch": "IND-SPARE",
			// 			"GrItem": "0001",
			// 			"GrNo": "5000000002",
			// 			"Material": "1000000001",
			// 			"MaterialDesc": "1000000001-Raw Material Normal",
			// 			"OpenTransQty": "0",
			// 			"Plant": "1001",
			// 			"QtyRemove": "0",
			// 			"RequirementNo": "100290",
			// 			"RequirementType": "K",
			// 			"SSInd": "",
			// 			"SUNo": "410000000021",
			// 			"SplStockNo": "",
			// 			"StockCat": "",
			// 			"StockPutaway": "0",
			// 			"StorageBin": "001-01-01",
			// 			"BinStorage": "001-01-03",
			// 			"StorageLocation": "FE07",
			// 			"StorageType": "GRO",
			// 			"StorageUnitType": "S1",
			// 			"TotalQty": "1",
			// 			"UoM": "EA",
			// 			"WhsNo": "FE7"
			// 		}]
			// 	}]

			// 	// ReservationItemsSet: [{
			// 	// 	MoveType: "261",
			// 	// 	UserID: "P90008886",
			// 	// 	PostingDate: "14.09.2020",
			// 	// 	Reservation: "190001",
			// 	// 	OrderID: "45463454635",
			// 	// 	Flag: "true",
			// 	// 	Material: "1000000001",
			// 	// 	MaterialName: "Raw Material Normal",
			// 	// 	OpenQuantity: 45,
			// 	// 	BaseUnit: "",
			// 	// 	CostCenter: "",
			// 	// 	CCDesc: "",
			// 	// 	qtyCount: 5,
			// 	// 	SUNo: "410000000001",
			// 	// 	toBin: "",
			// 	// 	StoBin: "R001C",
			// 	// 	DestinationSU: "410000000001",
			// 	// 	AvailableStock: "45",
			// 	// 	StorageBin: "001-01-01",
			// 	// 	usedStock: "40"
			// 	// }, {
			// 	// 	MoveType: "261",
			// 	// 	UserID: "P90008886",
			// 	// 	PostingDate: "14.09.2020",
			// 	// 	Reservation: "190002",
			// 	// 	OrderID: "45463454524",
			// 	// 	Material: "1000000002",
			// 	// 	Flag: "true",
			// 	// 	MaterialName: "Raw Material Normal1",
			// 	// 	OpenQuantity: 45,
			// 	// 	BaseUnit: "",
			// 	// 	CostCenter: "UOM",
			// 	// 	CCDesc: "",
			// 	// 	qtyCount: 5,
			// 	// 	SUNo: "410000000003",
			// 	// 	toBin: "",
			// 	// 	StoBin: "R002C",
			// 	// 	DestinationSU: "410000000003",
			// 	// 	AvailableStock: "45",
			// 	// 	StorageBin: "001-02-01",
			// 	// 	usedStock: "40"
			// 	// }, {
			// 	// 	MoveType: "261",
			// 	// 	UserID: "P90008886",
			// 	// 	PostingDate: "14.09.2020",
			// 	// 	Reservation: "190003",
			// 	// 	OrderID: "45463454524",
			// 	// 	Material: "1100000001",
			// 	// 	Flag: "true",
			// 	// 	MaterialName: "Packaging  Material Normal",
			// 	// 	OpenQuantity: 45,
			// 	// 	BaseUnit: "",
			// 	// 	CostCenter: "UOM",
			// 	// 	CCDesc: "",
			// 	// 	qtyCount: 5,
			// 	// 	SUNo: "410000000004",
			// 	// 	toBin: "",
			// 	// 	StoBin: "R002C",
			// 	// 	DestinationSU: "410000000004",
			// 	// 	AvailableStock: "45",
			// 	// 	StorageBin: "001-03-01",
			// 	// 	usedStock: "40"
			// 	// }, {
			// 	// 	MoveType: "261",
			// 	// 	UserID: "P90008886",
			// 	// 	PostingDate: "14.09.2020",
			// 	// 	Reservation: "190004",
			// 	// 	OrderID: "45463454524",
			// 	// 	Material: "1200000001",
			// 	// 	Flag: "true",
			// 	// 	MaterialName: "Spare Material Normal",
			// 	// 	OpenQuantity: 45,
			// 	// 	BaseUnit: "",
			// 	// 	CostCenter: "UOM",
			// 	// 	CCDesc: "",
			// 	// 	qtyCount: 5,
			// 	// 	SUNo: "410000000005",
			// 	// 	toBin: "",
			// 	// 	StoBin: "R002C",
			// 	// 	DestinationSU: "410000000005",
			// 	// 	AvailableStock: "45",
			// 	// 	StorageBin: "002-01-01",
			// 	// 	usedStock: "40"
			// 	// }, {
			// 	// 	MoveType: "261",
			// 	// 	UserID: "P90008886",
			// 	// 	PostingDate: "01.09.2020",
			// 	// 	Reservation: "190005",
			// 	// 	OrderID: "45463454611",
			// 	// 	Material: "1300000001",
			// 	// 	Flag: "true",
			// 	// 	MaterialName: "Finished Goods Normal",
			// 	// 	OpenQuantity: 45,
			// 	// 	BaseUnit: "",
			// 	// 	CostCenter: "",
			// 	// 	CCDesc: "",
			// 	// 	qtyCount: 5,
			// 	// 	SUNo: "410000000006",
			// 	// 	toBin: "",
			// 	// 	StoBin: "R005C",
			// 	// 	DestinationSU: "410000000006",
			// 	// 	AvailableStock: "45",
			// 	// 	StorageBin: "002-01-01",
			// 	// 	usedStock: "45"
			// 	// }]

			// }), "oModelRAR");

			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				selectedListItem: "",
				qtyCount: "",
				validatedSUArr: []
			}), "listModel");

			this.getView().setModel(new sap.ui.model.json.JSONModel({
				sortItems: [],
				groupItems: [],
				filterItems: [],
				dateItem: [{
					datePicker: ""
				}]
			}), "filterModel");
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				SUTOSetModel: ""
			}), "SUTOSetModel");
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "binModel");
			this.searchDateObj = {
				selectedDate: "",
				hasDate: false
			};
			this.getList();
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
		},

		onNavBack: function (oEvent) {
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "Return_List") {
				/*if (window.plugins.intentShim) {
					window.plugins.intentShim.unregisterBroadcastReceiver();
				}*/
				util.navBack();
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScanReturnAgainstRes").setVisible(false);
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "Return_Detail_List") {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScanReturnAgainstRes").setVisible(false);
				this.getView().byId("btnSaveReturnAgainstRes").setVisible(false);
				this.onClearPress();
				this.getView().byId("returnResIcontab").setSelectedKey("Return_List");
				this.getView().byId("returnResIcontab").getItems()[1].setEnabled(false);
			}
			var searchFieldCntrl = this.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
				0].getFields()[0].getItems()[0];
			searchFieldCntrl.setValue("");
			searchFieldCntrl.getDomRef().children[0].children[0].value = "";
		},

		onLogout: function () {
			var that = this;
			sap.m.MessageBox.show("Do you want to Logout?", {
				icon: sap.m.MessageBox.Icon.QUESTION,
				title: "Confirm",
				actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
				onClose: function (oAction) {
					if (oAction == "OK") {
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							if (window.plugins) {
								if (window.plugins.intentShim) {
									window.plugins.intentShim.unregisterBroadcastReceiver();
								}
							}
						}

						that.getView().byId("returnResIcontab").setSelectedKey("Return_List");
						that.getOwnerComponent().getRouter(that).navTo("Login");
						that.onClearPress();
						// that.getView().byId("btnSave").setVisible(false);
						// sap.ui.getCore().Clone = "false";
						//this.onClearPress();
						//this.getView().byId("barcode").setVisible(true);
						// that.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
					}
				}
			});
		},

		onListLiveSearch: function (oEvent) {
			var searchObject = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0]
				.getFields()[
					0].getItems()[0].getValue();
			var table = this.getView().byId("sampleicontab").getItems()[0].getContent()[1];
			var binding = table.getBinding("items");
			if (!searchObject) {
				binding.filter([]);
			} else {
				binding.filter(new sap.ui.model.Filter({
					filters: [
						new sap.ui.model.Filter("Reservation", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("OrderID", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("MaterialName", sap.ui.model.FilterOperator.Contains, searchObject)
					]
				}));
			}
		},

		onListLiveSearch: function (oEvent) {
			var searchObject = this.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0]
				.getFields()[
					0].getItems()[0].getValue();
			var table = this.getView().byId("returnResIcontab").getItems()[0].getContent()[1];
			var binding = table.getBinding("items");
			if (!searchObject) {
				binding.filter([]);
			} else {
				binding.filter(new sap.ui.model.Filter({
					filters: [
						new sap.ui.model.Filter("Reservation", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("OrderID", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("MaterialName", sap.ui.model.FilterOperator.Contains, searchObject)
					]
				}));
			}
		},

		getTodayDate: function (oEvent) {
			oEvent.getSource().setMaxDate(new Date());
		},
		//@@firesOnDateChange
		handleFromChange: function (oEvent) {
			if (oEvent.getSource().getValue()) {
				this.searchDateObj["hasDate"] = true;
				this.searchDateObj["selectedDate"] = oEvent.getSource().getValue();
			} else {
				this.searchDateObj["hasDate"] = false;
				this.searchDateObj["selectedDate"] = oEvent.getSource().getValue();
			}

		},

		handleResetFilter: function (oEvent) {
			var oList = this.getView().byId("returnResIcontab").getItems()[0].getContent()[1];
			var oBinding = oList.getBinding("items");
			oBinding.filter([]);
		},
		handleConfirm: function (oEve) {
			var that = this;
			var filFunc = function () {
				//filter item
				var list = that.getView().byId("returnResIcontab").getItems()[0].getContent()[1];

				if (oEve.getParameter('filterCompoundKeys')) {
					var filterKey = Object.keys(oEve.getParameter('filterCompoundKeys'))[0];
					var params = oEve.getParameters();
					var oBinding = list.getBinding("items");
					var aFilter = [];
					for (var i in params.filterItems) {
						aFilter.push(new sap.ui.model.Filter(filterKey, sap.ui.model.FilterOperator.Contains, params.filterItems[i].getText()));
					}
					if (aFilter.length > 0) {
						oBinding.filter(new sap.ui.model.Filter({
							filters: aFilter
						}));
					} else {
						oBinding.filter([]);
					}
				}

				//sort
				if (oEve.getParameter('sortItem')) {
					var sortOrderVal = oEve.getParameter('sortDescending');
					var sortKey = oEve.getParameter('sortItem').getProperty('key');
					list.getBinding('items').sort(new sap.ui.model.Sorter(sortKey, sortOrderVal));
				}

			};
			if (this.searchDateObj["hasDate"]) {
				this.searchDateObj["hasDate"] = false;
				this.getList();
			} else {
				filFunc(oEve);
			}
		},
		handleCancel: function () {
			this.viewSettingDlg();
		},
		viewSettingDlg: function () {
			// util.viewSettingDlg(this, "/ReservationItemsSet", "/#ReservationItems/", ["Reservation", "OrderID", "MaterialAndDesc"]);

			var that = this;
			var listModel = that.getView().getModel('listModel');
			var filterModel = that.getView().getModel("filterModel");
			filterModel.getData().filterItems = [];
			filterModel.getData().sortItems = [];
			filterModel.getData().dateItem = [{
				datePicker: ""
			}];
			filterModel.refresh();
			var oMetaModel = that.getOwnerComponent().getModel();
			// var itemObj = oMetaModel.oMetadata.mEntityTypes[EntitySet].property;
			var itemObj = [{
				name: "Reservation",
				sapLabel: "Reservation"
			}, {
				name: "ReservationItem",
				sapLabel: "Item no."
			}, {
				name: "RecordType",
				sapLabel: "Record type"
			}, {
				name: "Material",
				sapLabel: "Material"
			}, {
				name: "ResvnItmRequiredQtyInBaseUnit",
				sapLabel: "Requirement Quantity"
			}, {
				name: "BaseUnit",
				sapLabel: "Base Unit of Measure"
			}, {
				name: "Plant",
				sapLabel: "Plant"
			}, {
				name: "StorageLocation",
				sapLabel: "Storage location"
			}, {
				name: "Bin"
			}, {
				name: "ResvnItmWithdrawnQtyInBaseUnit",
				sapLabel: "Quantity withdrawn"
			}, {
				name: "OpenQuantity"
			}, {
				name: "ReqDate",
				sapLabel: "Requirements date"
			}, {
				name: "FisInd",
				sapLabel: "Final issue"
			}, {
				name: "Batch",
				sapLabel: "Batch"
			}, {
				name: "SpecStockInd",
				sapLabel: "Special Stock"
			}, {
				name: "Vendor",
				sapLabel: "Vendor"
			}, {
				name: "MaterialName",
				sapLabel: "Material Description"
			}, {
				name: "UserID",
				sapLabel: "User"
			}, {
				name: "GRNo",
				sapLabel: "Material Document"
			}, {
				name: "WhsNo",
				sapLabel: "Warehouse Number"
			}, {
				name: "ToNum",
				sapLabel: "TO Number"
			}, {
				name: "StorageBin",
				sapLabel: "Storage Bin"
			}, {
				name: "OrderID",
				sapLabel: "Order"
			}, {
				name: "SalesOrder",
				sapLabel: "Sales Order"
			}, {
				name: "MoveType",
				sapLabel: "Movement type"
			}, {
				name: "Customer",
				sapLabel: "Customer"
			}, {
				name: "CostCenter",
				sapLabel: "Cost Center"
			}, {
				name: "CostCenDes",
				sapLabel: "Name"
			}, {
				name: "ScanSUNo"
			}, {
				name: "MaterialAndDesc",
				sapLabel: "Material - Material Description"
			}, {
				name: "ReturnMsg"
			}];
			var keyArr = itemObj.map(function (obj) {
				return obj.name;
			});
			for (var i = 0; i < keyArr.length; i++) {
				// var oText = oMetaModel.getProperty(EntityName + keyArr[i] + "/@sap:label");
				var oText = itemObj[i].sapLabel;
				if (oText) {
					if (keyArr[i] === 'Material' || keyArr[i] === 'Reservation' || keyArr[i] === 'MaterialName' || keyArr[i] === 'OrderID') {
						// var valMatchFlag;
						// for (var k = 0; k < valArr.length; k++) {
						// 	if (keyArr[i] === valArr[k]) {
						// 		valMatchFlag = true;
						// 		break;
						// 	} else {
						// 		valMatchFlag = false;
						// 	}
						// }
						// if (valMatchFlag) {
						filterModel.getData().sortItems.push({
							name: oText,
							value: keyArr[i],
							selected: i === 1 ? true : false
						});

						var aItem = listModel.getData().items.map(function (obj, ind, arr) {
							return obj[keyArr[i]];
						});
						var uniqItemArr = aItem.filter(function (value, index, sArr) {
							return sArr.indexOf(value) === index;
						});
						var dumArr = [];
						uniqItemArr.forEach(function (obj) {
							var a = {
								filKey: obj
							};
							dumArr.push(a);
						});
						filterModel.getData().filterItems.push({
							name: oText,
							key: keyArr[i],
							value: dumArr
						});
					}
				}
			}
			filterModel.refresh();

		},
		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			// util.handleOpenDialog(this);

			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				Fragment.load({
					name: "com.timad.internalwms.Fragment.DialogRAR",
					controller: this
				}).then(function (oDialog) {
					this._oDialogs["Dialog"] = oDialog;
					this.getView().addDependent(this._oDialogs["Dialog"]);
					// opens the dialog
					this._oDialogs["Dialog"].open();
				}.bind(this));
			} else {
				// opens the requested dialog
				this._oDialogs["Dialog"].open();
			}

			// var that = this;
			// var oDialogFragment = that._oDialogs["Dialog"];

			// if (oDialogFragment instanceof Promise) {
			// 	oDialogFragment.then(function (oDialog) {
			// 		that.getView().addDependent(that._oPopover);
			// 		oDialog
			// 		//	.setFilterSearchCallback(null)
			// 			.setFilterSearchOperator(sap.m.StringFilterOperator.Contains)
			// 			.open();
			// 	}.bind(that));
			// } else {
			// 	oDialogFragment
			// 		.setFilterSearchCallback(null)
			// 		.setFilterSearchOperator(sap.m.StringFilterOperator.Contains)
			// 		.open();
			// }
			// return that._oDialogs["Dialog"];
		},
		//@@toGetCameraScanVal
		// handleBarcodeScan: function () {
		// 	util.handleBarcodeScan(this);
		// },
		// handleConfirm: function (oEvent) {
		// 	//filter item
		// 	var list = this.getView().byId("returnResIcontab").getItems()[0].getContent()[1];
		// 	var filterKey = Object.keys(oEvent.getParameter('filterCompoundKeys'))[0];
		// 	var params = oEvent.getParameters();
		// 	var oBinding = list.getBinding("items");
		// 	var aFilter = [];
		// 	for (var i in params.filterItems) {
		// 		aFilter.push(new sap.ui.model.Filter(filterKey, sap.ui.model.FilterOperator.Contains, params.filterItems[i].getText()));
		// 	}
		// 	if (aFilter.length > 0) {
		// 		oBinding.filter(new sap.ui.model.Filter({
		// 			filters: aFilter
		// 		}));
		// 	} else {
		// 		oBinding.filter([]);
		// 	}

		// 	//sort
		// 	if (oEvent.getParameter('sortItem')) {
		// 		var sortOrderVal = oEvent.getParameter('sortDescending');
		// 		var sortKey = oEvent.getParameter('sortItem').getProperty('key');
		// 	}

		// 	//group
		// 	// if (oEvent.getParameter('groupItem')) {
		// 	// 	var groupOrderVal = oEvent.getParameter('groupDescending');
		// 	// 	var groupKey = oEvent.getParameter('groupItem').getProperty('key');

		// 	// }

		// 	var list = this.getView().byId("returnResIcontab").getItems()[0].getContent()[1];

		// 	list.getBinding('items').sort(new sap.ui.model.Sorter(sortKey, sortOrderVal)); // , groupOrderVal, function (oGroup) {
		// 	// 	return new sap.m.GroupHeaderListItem({
		// 	// 		title: oGroup.key,
		// 	// 		upperCase: false
		// 	// 	});
		// 	// });
		// },

		getList: function (partialPostFlag) {
			var oModel = this.getOwnerComponent().getModel("oModelRAR");
			var listModel = this.getView().getModel('listModel');

			var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "dd.MM.yyyy"
			});
			var todayDate = dtFormat.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat.format(new Date(this.searchDateObj["selectedDate"]));
			}
			// var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;

			var date = new Date();

			if (todayDate.split(".")[0] == date.getDate() - 1) {
				for (var i = 2; i < 3; i++) {
					if (oModel.getData().ReservationItemsSet[i].Flag == "true") {
						oModel.getData().ReservationItemsSet[i].PostingDate = todayDate;
					} else {
						oModel.getData().ReservationItemsSet[i].PostingDate = "";

					}
				}
				this.getOwnerComponent().getModel("oModelRAR").refresh();
			}
			// if (todayDate.split(".")[0] == date.getDate() - 2) {
			// 	for (var i = 2; i < 3; i++) {
			// 		if (oModel.getData().ReservationItemsSet[i].Flag == "true") {
			// 			oModel.getData().ReservationItemsSet[i].PostingDate = todayDate;
			// 		} else {
			// 			oModel.getData().ReservationItemsSet[i].PostingDate = "";

			// 		}
			// 	}
			// 	this.getOwnerComponent().getModel("oModelPrint").refresh();
			// }
			if (todayDate.split(".")[0] == date.getDate()) {
				for (var i = 0; i < 2; i++) {
					if (oModel.getData().ReservationItemsSet[i].Flag == "true") {
						oModel.getData().ReservationItemsSet[i].PostingDate = todayDate;
					} else {
						oModel.getData().ReservationItemsSet[i].PostingDate = "";

					}
				}
				this.getOwnerComponent().getModel("oModelRAR").refresh();
			}
			// else{
			// 		oModel.getData().ReservationItemsSet[i].PostingDate = "";
			// }
			// ReservationItemsSet.forEach(function (obj) {
			// 	var formatedDate = dtFormat.format(obj.PostingDate);
			// 	var formatedDate1 = dtFormat.format(obj.DocumentDate);
			// 	obj["PostingDate"] = formatedDate;
			// 	obj["DocumentDate"] = formatedDate;
			// });
			var ReservationItemsSet = oModel.getData().ReservationItemsSet;
			var filteredd = ReservationItemsSet.filter(function (item) {
				return item.PostingDate === todayDate;
			});
			var listModel = new JSONModel({
				items: filteredd,
				selectedListItem: "",
				qtyCount: "",
				validatedSUArr: []
			});
			this.getView().setModel(listModel, "listModel");
			// var uniqueFilter = [];
			// for (var i = 0; i <= filteredd.length; i++) {
			// 	if (i === 0) {
			// 		uniqueFilter.push(filteredd[i]);
			// 	} else {
			// 		uniqueFilter.filter(function (item) {
			// 			if (filteredd[i].SupplierAndName !== item.SupplierAndName) uniqueFilter.push(filteredd[i]);
			// 		});

			// 	}
			// }

			// this.getOwnerComponent().getModel("listModel").setData({
			// 	items: oResponse.results
			// });
			this.getView().getModel("listModel").setSizeLimit(ReservationItemsSet.length);
			this.getView().getModel("listModel").refresh();
			this.viewSettingDlg();
		},
		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},

		bindBin: function (result) {
			result.toBin = "";
			var SUBin = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageBin;
			if (result.StoBin === SUBin) {
				this.getView().getModel("binModel").getData().items.push(result);
				this.getView().getModel("binModel").refresh();
				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
				validatedSUArr.ScanBin = result.StoBin;

				// var SUBin = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0]["StorageBin"];
				// if (result[0].StoBin === SUBin) {
				// this.getView().getModel("binModel").getData()["items"] = result;
				// this.getView().getModel("binModel").refresh();
				// var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
				// validatedSUArr.ScanBin = result.StoBin;
			} else {
				return "fail";
			}
		},
		bindSUTO: function (oResponse) {
			this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = oResponse;
			this.getView().getModel('SUTOSetModel').refresh();
		},

		onValidateSUBtn: function (oEvent) {
			var that = this;
			that.flagBinRAR = false;
			var sectionTab = this.byId("returnResIcontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements();
			sectionTab[5].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});
		},
		onValidateBinBtn: function (oEvent) {
			var that = this;
			that.flagBinRAR = true;
			var sectionTab = this.byId("returnResIcontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements();
			sectionTab[6].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});
		},
		handleBinInfo: function () {
			var oModel = this.getOwnerComponent().getModel();
			// var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			var materialNo = this.getView().getModel('listModel').getData()['selectedListItem'].Material;
			var oDialog = util.showLoader();
			oDialog.open();

			// oResponse.results.sort(function (b, x) {
			// 	return Number(b.StorageBin.split("-")[0]) - Number(x.StorageBin.split("-")[0])
			// });
			var binModel = this.getView().getModel('listModel').getData()['selectedListItem'].items
			var binLocationModel = new JSONModel({
				binLocation: binModel
			});
			this.getView().setModel(binLocationModel, "binLocationModel");
			// 							this.getView().getModel("binLocationModel").getData().binLocation = oResponse.results;
			this.getView().getModel("binLocationModel").refresh();
			// 			if (!this._oDialogs) {
			// 	this._oDialogs = {};
			// }
			// creates requested dialog if not yet created
			// if (!this._oDialogs["Dialog"]) {
			// 	Fragment.load({
			// 		name: "com.timad.internalwms.Fragment.DialogBin",
			// 		controller: this
			// 	}).then(function (oDialog) {
			// 		this._oDialogs["Dialog"] = oDialog;
			// 		this.getView().addDependent(this._oDialogs["Dialog"]);
			// 		// opens the dialog
			// 		this._oDialogs["Dialog"].open();
			// 	}.bind(this));
			// } else {
			// 	// opens the requested dialog
			// 	this._oDialogs["Dialog"].open();
			// }
			oDialog.close();
			var oDialog1 = new sap.m.Dialog({
				title: "Available in Bin",
				titleAlignment: "Center",
				type: "Message",
				content: [
					new sap.m.List({
						items: {
							path: 'binLocationModel>/binLocation',
							template: new sap.m.StandardListItem({
								title: "{binLocationModel>BinStorage}"
							})
						}
					})
				],
				beginButton: new sap.m.Button({
					text: "Close",
					press: function (oEvent) {
						oDialog1.close();
						oDialog1.destroy(true);
					}.bind(this)
				})
			}).addStyleClass("sapUiNoContentPadding");
			this.getView().addDependent(oDialog1);
			oDialog1.open();
			// oModel.read("/StorageBinListSet", {
			// 	filters: [new sap.ui.model.Filter("MaterialNo", "EQ", materialNo),
			// 		new sap.ui.model.Filter("UserID", "EQ", userId)
			// 	],
			// 	success: function (oResponse) {

			// 	}.bind(this),
			// 	// error: function (err) {
			// 	// 	oDialog.close();
			// 	// 	var oErrMsg = null;
			// 	// 	if ([500, 503, 502].indexOf(Number(err.statusCode)) !== -1) {
			// 	// 		oErrMsg = err.message;
			// 	// 	}
			// 	// 	if (Number(err.statusCode) === 403) {
			// 	// 		oErrMsg = err.responseText;
			// 	// 	}
			// 	// 	if (err.responseText && !oErrMsg) {
			// 	// 		oErrMsg = JSON.parse(err.responseText).error.message.value;
			// 	// 	}
			// 	// 	util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
			// 	// 	if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// 	// 		navigator.vibrate([200, 100, 200]);
			// 	// 	}
			// 	// }.bind(this)
			// });
		},
		onValidateData: function (oEvent) {
			if (oEvent.getParameters().query.trim()) {
				var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				if (oControl.getCustomData()[2]) {
					var url, filters = [];
					if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
						var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
						var atemp = stemp.split(",");
						// for (var i = 0; i < atemp.length; i++) {
						// 	if (i === 0) {
						// 		filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue().trim()));
						// 	} else {
						// 		switch (atemp[i]) {
						// 		case "Material":
						// 			filters.push(
						// 				new sap.ui.model.Filter(
						// 					atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Material
						// 				));
						// 			break;
						// 		case "Plant":
						// 			filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Plant));
						// 			break;
						// 		case "AvailableStock":
						// 			filters.push(new sap.ui.model.Filter(atemp[i], "GT", 0));
						// 			break;
						// 		case "StorageType":
						// 			filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0][
						// 				"StorageType"
						// 			]));
						// 			break;
						// 		}
						// 	}
						// }
					}
					// url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
					// util.readData.call(this, {
					// 	url: url,
					// 	filters: filters,
					// 	success: function (oResponse) {
					var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.SUNo == oControl.getValue());
					if (oResponse.length > 0) {
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							var status = this.bindBin(oResponse);
							if (status === "fail") {
								util.handleScanStatus(oControl, "Error", null);
								if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
									navigator.vibrate([200, 100, 200]);
								}
								var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
								var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " does not exist";
								util.showErrorDialog("error", sText, null, null, null, title);
								util.setBorderColor(oControl, "Error");
								return;
							}
							oControl.setEnabled(false);
							oButton.setEnabled(false);
							util.setBorderColor(oControl, "None");
							util.setBorderColor(oControl, "Success");
							if (oControl.getCustomData()[1].getValue() === "Save/Bin") {
								util.handleScanStatus(oControl, "Success", null);
								this.getView().byId("btnSaveIssueAgainstRes").setEnabled(true);
							}
						}
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
							this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = oResponse;
							this.getView().getModel('SUTOSetModel').refresh();
							this.SUObj = oResponse;
							var suVal = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0].SUNo;
							var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
							if (validatedSUArr.length > 0) {
								var flag = false;
								validatedSUArr.forEach(function (obj) {
									if (obj.SUNo === suVal) {
										flag = true;
									}
								});
								if (flag) {
									var vMsg = "Label is already scanned";
									util.showErrorDialog("information", vMsg);
									oControl.setValue("");
									oControl.getDomRef().children[0].children[0].value = "";
									oControl.getParent().getItems()[2].setEnabled(false);
									util.handleScanStatus(oControl, "Scan");
									this.handleFocus(this, oControl);
									return;
								}
							}
							var labelCountTxt = this.getView().getModel('listModel').getData().qtyCount;
							this.labelCountTxtArr = labelCountTxt.split("/");
							var diffVal = "";
							diffVal = Number(this.labelCountTxtArr[1]) - Number(this.labelCountTxtArr[0]);
							var oDialog1 = new sap.m.Dialog({
								title: "SU : " + suVal,
								titleAlignment: "Center",
								type: "Message",
								content: [
									new sap.m.VBox({
										items: [
											new sap.m.HBox({
												width: "100%",
												visible: true,
												items: [
													new sap.m.Label({
														text: "Available Qty",
														width: "100%"
													}).addStyleClass("sapUiLargeMarginEnd"),
													new sap.m.Text({
														text: this.SUObj[0].AvailableStock,
														width: "100%"
													}).addStyleClass("sapMLabelBold")
												]
											}).addStyleClass("sapUiTinyMargin"),
											new sap.m.HBox({
												width: "100%",
												visible: true,
												items: [
													new sap.m.Label({
														text: "Required Qty",
														width: "100%"
													}).addStyleClass("sapUiLargeMarginEnd"),
													new sap.m.Text({
														text: diffVal,
														width: "100%"
													}).addStyleClass("sapMLabelBold")
												]
											}).addStyleClass("sapUiTinyMargin"),
											new sap.m.VBox({
												width: "100%",
												visible: true,
												items: [
													new sap.m.Label({
														text: "Select Qty",
														width: "100%",
														required: true
													}),
													new sap.m.Input({
														value: "",
														width: "95%",
														type: "Number",
														liveChange: function (oEvt) {
															var val = +oEvt.getSource().getValue();
															if (val <= 0 || isNaN(val) || val > diffVal) {
																if (val === 0) {
																	oEvt.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
																		false);
																} else {
																	oEvt.getSource().setValueState(sap.ui.core.ValueState.Error);
																	oEvt.getSource().setValue("");
																	oEvt.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
																		false);
																}
															} else {
																oEvt.getSource().setValueState(sap.ui.core.ValueState.None);
																oEvt.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
																	true);
															}
														}.bind(this),
														maxLength: 10
													})
												]
											}).addStyleClass("sapUiTinyMargin")
										]
									})
								],
								beginButton: new sap.m.Button({
									text: "OK",
									enabled: false,
									type: "Emphasized",
									press: function (oEvnt) {
										this.userInput = oEvnt.getSource().getParent().getContent()[0].getItems()[2].getItems()[1].getValue();
										oControl.setValue(this.userInput);
											var oNextControl = this.getView().byId("frombin");
										// this.getView().byId("returnResIcontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
										// 	oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[
										// 	1];
										var obj = {
											suNo: suVal,
											qnty: this.userInput
										};
										this.ResArr.push(obj);
										util.handleScanStatus(oControl, "Success", oNextControl);
										this.handleFocus(this, oNextControl);
										oDialog1.close();
										oDialog1.destroy(true);
									}.bind(this)
								}),
								endButton: new sap.m.Button({
									text: "Cancel",
									press: function () {
										oControl.setValue("");
										util.handleScanStatus(oControl, "Scan");
										oControl.getParent().getItems()[2].setEnabled(false);
										this.handleFocus(this, oControl);
										oDialog1.close();
										oDialog1.destroy(true);
									}.bind(this)
								})
							});
							// var oDialog1 = new sap.m.Dialog({
							// 	title: "SU : " + suVal,
							// 	titleAlignment: "Center",
							// 	type: "Message",
							// 	content: [
							// 		new sap.m.VBox({
							// 			items: [
							// 				new sap.m.HBox({
							// 					width: "100%",
							// 					visible: true,
							// 					items: [
							// 						new sap.m.Label({
							// 							text: "Available Qty",
							// 							width: "100%"
							// 						}).addStyleClass("sapUiLargeMarginEnd"),
							// 						new sap.m.Text({
							// 							text: this.SUObj[0].AvailableStock,
							// 							width: "100%"
							// 						}).addStyleClass("sapMLabelBold")
							// 					]
							// 				}).addStyleClass("sapUiTinyMargin"),
							// 				new sap.m.HBox({
							// 					width: "100%",
							// 					visible: true,
							// 					items: [
							// 						new sap.m.Label({
							// 							text: "Required Qty",
							// 							width: "100%"
							// 						}).addStyleClass("sapUiLargeMarginEnd"),
							// 						new sap.m.Text({
							// 							text: diffVal,
							// 							width: "100%"
							// 						}).addStyleClass("sapMLabelBold")
							// 					]
							// 				}).addStyleClass("sapUiTinyMargin"),
							// 				new sap.m.VBox({
							// 					width: "100%",
							// 					visible: true,
							// 					items: [
							// 						new sap.m.Label({
							// 							text: "Select Qty",
							// 							width: "100%",
							// 							required: true
							// 						}),
							// 						new sap.m.Input({
							// 							value: "",
							// 							width: "95%",
							// 							type: "Number",
							// 							liveChange: function (oEvent) {
							// 								var val = +oEvent.getSource().getValue();
							// 								if (val > +this.SUObj[0].AvailableStock || val > +this.SUObj[0].AvailableStock || val <= 0 || isNaN(val) ||
							// 									val > diffVal) {
							// 									if (val === 0) {
							// 										oEvent.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
							// 											false);
							// 									} else {
							// 										oEvent.getSource().setValueState(sap.ui.core.ValueState.Error);
							// 										oEvent.getSource().setValue("");
							// 										oEvent.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
							// 											false);
							// 									}
							// 								} else {
							// 									oEvent.getSource().setValueState(sap.ui.core.ValueState.None);
							// 									oEvent.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
							// 										true);
							// 								}
							// 							}.bind(this),
							// 							maxLength: 10
							// 						})
							// 					]
							// 				}).addStyleClass("sapUiTinyMargin")
							// 			]
							// 		})
							// 	],
							// 	beginButton: new sap.m.Button({
							// 		text: "OK",
							// 		enabled: false,
							// 		type: "Emphasized",
							// 		press: function (oEvent) {
							// 			this.userInput = oEvent.getSource().getParent().getContent()[0].getItems()[2].getItems()[1].getValue();
							// 			oControl.setValue(this.userInput);
							// 			var oNextControl = this.getView().byId("frombin");
							// 			// this.getView().byId("returnResIcontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
							// 			// 	oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[
							// 			// 	1];
							// 			util.handleScanStatus(oControl, "Success", oNextControl);
							// 			this.handleFocus(this, oNextControl)
							// 			var obj = {
							// 				suNo: suVal,
							// 				qnty: this.userInput
							// 			};
							// 			this.ResArr.push(obj);
							// 			oDialog1.close();
							// 			oDialog1.destroy(true);
							// 		}.bind(this)
							// 	}),
							// 	endButton: new sap.m.Button({
							// 		text: "Cancel",
							// 		press: function () {
							// 			oControl.setValue("");
							// 			util.handleScanStatus(oControl, "Scan");
							// 			oControl.getParent().getItems()[2].setEnabled(false);
							// 			this.handleFocus(this, oControl);
							// 			oDialog1.close();
							// 			oDialog1.destroy(true);
							// 		}.bind(this)
							// 	})
							// });
							oDialog1.open();;
						}
					} else {
						util.handleScanStatus(oControl, "Error", null);
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							navigator.vibrate([200, 100, 200]);
						}
						var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
						var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " does not exist";
						util.showErrorDialog("error", sText, null, null, null, title);
						util.setBorderColor(oControl, "Error");
					}
					// }.bind(this),
					// error: function (err) {
					// 	oDialog.close();
					// 	var errMsg = null;
					// 	if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
					// 		504) {
					// 		errMsg = err.message;
					// 	}
					// 	if (err.responseText) {
					// 		errMsg = JSON.parse(err.responseText).error.message.value;
					// 	}
					// 	util.showErrorDialog("error", errMsg, null, null, null, "Error");
					// }
					// });
				} else {
					if (oControl.getCustomData()[1].getValue() === "Save") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSaveIssueAgainstRes").setEnabled(true);
					} else {
						var oNextControl = this.getView().byId("returnResIcontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
							oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
					}
				}
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}
		},
		// onValidateData: function (oEvent) {
		// 	if (oEvent.getParameters().query) {
		// 		var oDialog = util.showLoader();
		// 		var oControl = oEvent.getSource().getParent().getItems()[1];
		// 		var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
		// 		if (oControl.getCustomData()[2]) {
		// 			oDialog.open();
		// 			oDialog.close();
		// 			var url, filters = [];
		// 			if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
		// 				var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
		// 				var atemp = stemp.split(",");
		// 				// for (var i = 0; i < atemp.length; i++) {
		// 				// 	if (i === 0) {
		// 				// 		filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue()));
		// 				// 	} else {
		// 				// 		switch (atemp[i]) {
		// 				// 		case "Material":
		// 				// 			filters.push(
		// 				// 				new sap.ui.model.Filter(
		// 				// 					atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Material
		// 				// 				));
		// 				// 			break;
		// 				// 		case "StoBin":
		// 				// 			filters.push(
		// 				// 				new sap.ui.model.Filter(
		// 				// 					atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.StorageBin
		// 				// 				));
		// 				// 			break;
		// 				// 		case "WhNo":
		// 				// 			filters.push(
		// 				// 				new sap.ui.model.Filter(
		// 				// 					atemp[i], "EQ", this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].warehouse
		// 				// 				));
		// 				// 			break;
		// 				// 		case "Plant":
		// 				// 			filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Plant));
		// 				// 			break;
		// 				// 		case "AvailableStock":
		// 				// 			filters.push(new sap.ui.model.Filter(atemp[i], "GT", 0));
		// 				// 			break;
		// 				// 		case "StorageType":
		// 				// 			filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0][
		// 				// 				"StorageType"
		// 				// 			]));
		// 				// 			break;
		// 				// 		}
		// 				// 	}
		// 				// }
		// 			}
		// 			// url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
		// 			// util.readData.call(this, {
		// 			// 	url: url,
		// 			// 	filters: filters,
		// 			// 	success: function (oResponse) {
		// 			// 		oDialog.close();
		// 			// 		if (oResponse.results.length > 0) {
		// 			// 			if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
		// 			// 				/*var status = this.bindBin(oResponse.results);
		// 			// 				if (status === "fail") {
		// 			// 					util.handleScanStatus(oControl, "Error", null);
		// 			// 					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 			// 						navigator.vibrate([200, 100, 200]);
		// 			// 					}
		// 			// 					var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
		// 			// 					var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
		// 			// 					util.showErrorDialog("error", sText, null, null, null, title);
		// 			// 					util.setBorderColor(oControl, "Error");
		// 			// 					return;
		// 			// 				}*/

		// 			// 				oControl.setEnabled(false);
		// 			// 				oButton.setEnabled(false);
		// 			// 				util.setBorderColor(oControl, "None");
		// 			// 				util.setBorderColor(oControl, "Success");
		// 			// 				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
		// 			// 				var SUTOSetModel = this.getView().getModel("SUTOSetModel");
		// 			// 				var SUToArr = SUTOSetModel.getData().SUTOSetModel;
		// 			// 				var labelCountTxt = this.getView().getModel('listModel').getData().qtyCount;
		// 			// 				this.labelCountTxtArr = labelCountTxt.split("/");
		// 			// 				var diffVal = "",
		// 			// 					labelCnt = "",
		// 			// 					oNextControl = "";
		// 			// 				diffVal = Number(this.labelCountTxtArr[1]) - Number(this.labelCountTxtArr[0]);
		// 			// 				if (Number(SUToArr[0].AvailableStock) >= diffVal) {
		// 			// 					this.labelCountTxtArr[0] = Number(this.labelCountTxtArr[0]) + diffVal;
		// 			// 					labelCnt = this.labelCountTxtArr.join('/');
		// 			// 					this.getView().getModel('listModel').getData().qtyCount = labelCnt;
		// 			// 					this.getView().getModel('listModel').refresh();
		// 			// 					SUToArr[0]["usedStock"] = diffVal;
		// 			// 				} else if (Number(SUToArr[0].AvailableStock) < diffVal) {
		// 			// 					this.labelCountTxtArr[0] = Number(this.labelCountTxtArr[0]) + Number(SUToArr[0].AvailableStock);
		// 			// 					labelCnt = this.labelCountTxtArr.join('/');
		// 			// 					this.getView().getModel('listModel').getData().qtyCount = labelCnt;
		// 			// 					this.getView().getModel('listModel').refresh();
		// 			// 					SUToArr[0]["usedStock"] = SUToArr[0].AvailableStock;
		// 			// 				}
		// 			// 				if (parseInt(this.labelCountTxtArr[0]) === parseInt(this.labelCountTxtArr[1])) {
		// 			// 					oControl.setEnabled(false);
		// 			// 					oButton.setEnabled(false);
		// 			// 					util.setBorderColor(oControl, "None");
		// 			// 					util.setBorderColor(oControl, "Success");
		// 			// 				} else {
		// 			// 					var oNextControl = oControl.getParent().getParent().getParent().getFormElements()[5].getFields()[0].getItems()[1];
		// 			// 					oNextControl.setValue();
		// 			// 					oControl.setValue();
		// 			// 					oNextControl.setEnabled(true);
		// 			// 					util.handleScanStatus(oNextControl, "Scan");
		// 			// 					this.handleFocus(this, oNextControl);
		// 			// 				}
		// 			// 				SUTOSetModel.refresh();
		// 			// 				validatedSUArr.push(SUToArr[0]);
		// 			// 				validatedSUArr[validatedSUArr.length - 1]["ScanBin"] = oResponse.results[0].StoBin;
		// 			// 				var title = "Information";
		// 			// 				var sText = "Quantity " + SUToArr[0].usedStock + " added from SU# " + SUToArr[0].SUNo + " for Storage Type " + SUToArr[0].StorageType +
		// 			// 					" and Storage Bin " + SUToArr[0].StorageBin;
		// 			// 				util.showErrorDialog("information", sText, null, null, null, title);

		// 			// 				if (oControl.getCustomData()[1].getValue() === "Save/Bin") {
		// 			// 					util.handleScanStatus(oControl, "Success", null);
		// 			// 					this.getView().byId("btnSaveReturnAgainstRes").setEnabled(true);
		// 			// 				}
		// 			// 			}
		// 			// 			if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
		// 			// 				this.getView().byId("btnSaveReturnAgainstRes").setEnabled(false);
		// 			// 				this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = oResponse.results;
		// 			// 				this.getView().getModel('SUTOSetModel').refresh();
		// 			// 				oControl.setValue(this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0]["AvailableStock"]);
		// 			// 				var suVal = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0].SUNo;
		// 			// 				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
		// 			// 				if (validatedSUArr.length > 0) {
		// 			// 					var flag = false;
		// 			// 					validatedSUArr.forEach(function (obj) {
		// 			// 						if (obj.DestinationSU === suVal) {
		// 			// 							flag = true;
		// 			// 						}
		// 			// 					});
		// 			// 					if (flag) {
		// 			// 						var vMsg = "SU is scanned already";
		// 			// 						util.showErrorDialog("information", vMsg);
		// 			// 						oControl.setValue("");
		// 			// 						oControl.getDomRef().children[0].children[0].value = "";
		// 			// 						util.handleScanStatus(oControl, "Scan");
		// 			// 						this.handleFocus(this, oControl);
		// 			// 						return;
		// 			// 					}
		// 			// 				}
		// 			// 				oNextControl = this.getView().byId("returnResIcontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
		// 			// 					oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
		// 			// 				util.handleScanStatus(oControl, "Success", oNextControl);
		// 			// 				this.handleFocus(this, oNextControl);
		// 			// 				oNextControl.setValue();
		// 			// 			}
		// 			// 		} else {
		// 			// 			//this.getView().byId("btnSaveReturnAgainstRes").setEnabled(false);
		// 			// 			util.handleScanStatus(oControl, "Error", null);
		// 			// 			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 			// 				navigator.vibrate([200, 100, 200]);
		// 			// 			}
		// 			// 			var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
		// 			// 			var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " not found";
		// 			// 			util.showErrorDialog("error", sText, null, null, null, title);
		// 			// 			util.setBorderColor(oControl, "Error");
		// 			// 		}
		// 			// 	}.bind(this),
		// 			// 	error: function (err) {
		// 			// 		//this.getView().byId("btnSaveReturnAgainstRes").setEnabled(false);
		// 			// 		var errMsg = null;
		// 			// 		if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
		// 			// 			504) {
		// 			// 			errMsg = err.message;
		// 			// 		}
		// 			// 		if (err.responseText) {
		// 			// 			errMsg = JSON.parse(err.responseText).error.message.value;
		// 			// 		}
		// 			// 		util.showErrorDialog("error", null, errMsg, null, null, null, "Error");
		// 			// 	}
		// 			// });
		// 			var sValue = oEvent.getSource().getValue();
		// 			sValue = sValue.replace(/[ ,]+/g, "%20").toUpperCase();
		// 			var data = [];
		// 			data.push(this.getView().getModel("listModel").getData().selectedListItem);
		// 				var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.SUNo == oControl.getValue());
		// 			var results = [];
		// 			 for (var i = 0; i < data.length; i++) {
		// 				// if (sValue === "00100000424500100041-13797" || sValue === "00100000424500100041-13798" || sValue === "00100000424500100041-13799") {
		// 				var bin, serial, mat, toBin, StoBin;
		// 				// if (sValue === "00100000424500100041-13798") {
		// 				// if (sValue == data[i].SUNo) {
		// 				// 	bin = "X";
		// 				// 	serial = "";
		// 				// 	mat = "MAT02";
		// 				// 	toBin = "";
		// 				// 	StoBin = "";
		// 				// 	results = data[i];
		// 				// 	sap.ui.getCore().sVal2 = sValue;
		// 					var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.SUNo == oControl.getValue());
		// 				if (oResponse.length > 0) {
		// 					if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
		// 						var status = this.bindBin(results);
		// 						if (status === "fail") {
		// 							util.handleScanStatus(oControl, "Error", null);
		// 							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 								navigator.vibrate([200, 100, 200]);
		// 							}
		// 							var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
		// 							var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
		// 							util.showErrorDialog("error", sText, null, null, null, title);
		// 							util.setBorderColor(oControl, "Error");
		// 							return;
		// 						}
		// 					}
		// 					oControl.setEnabled(false);
		// 					oButton.setEnabled(false);
		// 					util.setBorderColor(oControl, "None");
		// 					util.setBorderColor(oControl, "Success");
		// 					if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
		// 						this.getView().byId("btnSaveReturnAgainstRes").setEnabled(false);
		// 						this.bindSUTO(results);
		// 						// oControl.setValue(this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.AvailableStock);
		// 						oControl.setValue(results.Material);
		// 					}
		// 					// if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
		// 					this.bindBin(results);
		// 					// }
		// 					if (oControl.getCustomData()[1].getValue() === "Save") {
		// 						util.handleScanStatus(oControl, "Success", null);
		// 						this.getView().byId("btnSaveReturnAgainstRes").setEnabled(true);
		// 					} else {
		// 						// var oNextControl = this.getView().byId("returnResIcontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
		// 						// 	oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
		// 						// util.handleScanStatus(oControl, "Success", oNextControl);
		// 						// this.handleFocus(this, oNextControl);
		// 						this.validateSU(oControl);
		// 						break;
		// 					}

		// 				} else {
		// 					var vMsg = "Material is not valid";
		// 					util.showErrorDialog("error", vMsg);

		// 				}
		// 			 }

		// 		} else {
		// 			if (oControl.getCustomData()[1].getValue() === "Save") {
		// 				util.handleScanStatus(oControl, "Success", null);
		// 				this.getView().byId("btnSaveReturnAgainstRes").setEnabled(true);
		// 			} else {
		// 				var oNextControl = this.getView().byId("returnResIcontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
		// 					oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
		// 				util.handleScanStatus(oControl, "Success", oNextControl);
		// 				// this.handleFocus(this, oNextControl);
		// 			}
		// 		}
		// 	}
		// },
		onValidateBinData: function (oEvent) {
			if (oEvent.getParameters().query) {
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				var SUBin = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0]["StorageBin"];
				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
				if (SUBin === oControl.getValue()) {
					var bin = oControl.getValue();
					var SUTOSetModel = this.getView().getModel("SUTOSetModel");
					var SUToArr = SUTOSetModel.getData().SUTOSetModel;
					var labelCountTxt = this.getView().getModel('listModel').getData().qtyCount;
					this.labelCountTxtArr = labelCountTxt.split("/");
					var diffVal = "",
						labelCnt = "",
						oNextControl = "";
					diffVal = Number(this.labelCountTxtArr[1]) - Number(this.labelCountTxtArr[0]);
					if (Number(this.userInput) >= diffVal) {
						this.labelCountTxtArr[0] = Number(this.labelCountTxtArr[0]) + diffVal;
						labelCnt = this.labelCountTxtArr.join('/');
						this.getView().getModel('listModel').getData().qtyCount = labelCnt;
						this.getView().getModel('listModel').refresh();
						SUToArr[0]["usedStock"] = diffVal;
					} else if (Number(this.userInput) < diffVal) {
						this.labelCountTxtArr[0] = Number(this.labelCountTxtArr[0]) + Number(this.userInput);
						labelCnt = this.labelCountTxtArr.join('/');
						this.getView().getModel('listModel').getData().qtyCount = labelCnt;
						this.getView().getModel('listModel').refresh();
						SUToArr[0]["usedStock"] = this.userInput;
					}
					if (parseInt(this.labelCountTxtArr[0], 10) === parseInt(this.labelCountTxtArr[1], 10)) {
						oControl.setEnabled(false);
						oButton.setEnabled(false);
						util.setBorderColor(oControl, "None");
						util.setBorderColor(oControl, "Success");
					} else {
						var oNextControl = oControl.getParent().getParent().getParent().getFormElements()[5].getFields()[0].getItems()[1];
						oNextControl.setValue("");
						oControl.setValue("");
						oNextControl.setEnabled(true);
						util.handleScanStatus(oNextControl, "Scan");
						this.handleFocus(this, oNextControl);
					}
					SUTOSetModel.refresh();
					validatedSUArr.push(SUToArr[0]);
					var title = "Information";
					var sText = " SU# " + SUToArr[0].SUNo + "\n Quantity: " + SUToArr[0].usedStock + "\n Storage Bin: " + bin;
					util.showErrorDialog("information", sText, null, function () {
						if (Number(this.labelCountTxtArr[0]) !== Number(this.labelCountTxtArr[1])) {
							util.handleScanStatus(oControl, "Null");
							oControl.setValue("");
						}
					}.bind(this), null, title);
					if (oControl.getCustomData()[1].getValue() === "Save/Bin") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSaveReturnAgainstRes").setEnabled(true);
					}
				} else {
					util.handleScanStatus(oControl, "Error", null);
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						navigator.vibrate([200, 100, 200]);
					}
					var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
					var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " does not exist";
					util.showErrorDialog("error", sText, null, null, null, title);
					util.setBorderColor(oControl, "Error");
					return;
				}
			}
			// if (oEvent.getParameters().query) {
			// 	//var oDialog = util.showLoader();
			// 	var oControl = oEvent.getSource().getParent().getItems()[1];
			// 	var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
			// 	// var SUBin = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0]["StorageBin"];
			// 	var SUBin = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageBin;
			// 	var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
			// 	if (SUBin == oControl.getValue().trim().toUpperCase()) {

			// 		var SUTOSetModel = this.getView().getModel("SUTOSetModel");
			// 		var SUToArr = SUTOSetModel.getData().SUTOSetModel;
			// 		var labelCountTxt = this.getView().getModel('listModel').getData().qtyCount;
			// 		this.labelCountTxtArr = labelCountTxt.split("/");
			// 		var diffVal = "",
			// 			labelCnt = "",
			// 			oNextControl = "";
			// 		diffVal = Number(this.labelCountTxtArr[1]) - Number(this.labelCountTxtArr[0]);
			// 		if (Number(SUToArr.AvailableStock) >= diffVal) {
			// 			this.labelCountTxtArr[0] = Number(this.labelCountTxtArr[0]) + diffVal;
			// 			labelCnt = this.labelCountTxtArr.join('/');
			// 			this.getView().getModel('listModel').getData().qtyCount = labelCnt;
			// 			this.getView().getModel('listModel').refresh();
			// 			SUToArr["usedStock"] = diffVal;
			// 		} else if (Number(SUToArr.AvailableStock) < diffVal) {
			// 			this.labelCountTxtArr[0] = Number(this.labelCountTxtArr[0]) + Number(SUToArr[0].AvailableStock);
			// 			labelCnt = this.labelCountTxtArr.join('/');
			// 			this.getView().getModel('listModel').getData().qtyCount = labelCnt;
			// 			this.getView().getModel('listModel').refresh();
			// 			SUToArr["usedStock"] = SUToArr.AvailableStock;
			// 		}
			// 		if (parseInt(this.labelCountTxtArr[0], 10) === parseInt(this.labelCountTxtArr[1], 10)) {
			// 			oControl.setEnabled(false);
			// 			oButton.setEnabled(false);
			// 			util.setBorderColor(oControl, "None");
			// 			util.setBorderColor(oControl, "Success");
			// 		} else {
			// 			var oNextControl = oControl.getParent().getParent().getParent().getFormElements()[5].getFields()[0].getItems()[1];
			// 			oNextControl.setValue("");
			// 			oControl.setValue("");
			// 			oNextControl.setEnabled(true);
			// 			util.handleScanStatus(oNextControl, "Scan");
			// 			this.handleFocus(this, oNextControl);
			// 		}
			// 		SUTOSetModel.refresh();
			// 		validatedSUArr.push(SUToArr);
			// 		var title = "Information";
			// 		//var sText = "Quantity " + SUToArr[0].usedStock + " added. SU# " + SUToArr[0].SUNo + " from Storage Type " + SUToArr[0].StorageType +
			// 		//	" and Storage Bin " + SUToArr[0].StorageBin;
			// 		var sText = " SU# " + SUToArr.SUNo + "\n Quantity: " + SUToArr.usedStock + "\n Storage Bin: " + SUToArr.StorageBin;
			// 		util.showErrorDialog("information", sText, null, function () {
			// 			if (parseInt(this.labelCountTxtArr[0], 10) !== parseInt(this.labelCountTxtArr[1], 10)) {
			// 				util.handleScanStatus(oControl, "Null");
			// 			}

			// 		}.bind(this), null, title);
			// 		if (oControl.getCustomData()[1].getValue() === "Save/Bin") {
			// 			util.handleScanStatus(oControl, "Success", null);
			// 			this.getView().byId("btnSaveReturnAgainstRes").setEnabled(true);
			// 		}
			// 	} else {
			// 		util.handleScanStatus(oControl, "Error", null);
			// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// 			navigator.vibrate([200, 100, 200]);
			// 		}
			// 		var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
			// 		var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " does not exist";
			// 		util.showErrorDialog("error", sText, null, null, null, title);
			// 		util.setBorderColor(oControl, "Error");
			// 		return;
			// 	}
			// }
		},
		validateSU: function (oControl) {
			var that = this;
			var suVal = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.SUNo;
			// var suVal = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0].SUNo;
			var validatedSUArr = that.getView().getModel('listModel').getData().validatedSUArr;
			if (validatedSUArr.length > 0) {
				var flag = false;
				validatedSUArr.forEach(function (obj) {
					if (obj.DestinationSU === suVal) {
						flag = true;
					}
				});
				if (flag) {
					var vMsg = "SU is scanned already";
					util.showErrorDialog("information", vMsg);
					oControl.setValue("");
					oControl.getDomRef().children[0].children[0].value = "";
					util.handleScanStatus(oControl, "Scan");
					that.handleFocus(that, oControl);
				} else {
					that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
				}
			} else {
				that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
			}
		},
		handleValidationForSU: function (that, oControl, suVal, validatedSUArr) {
			var SUTOSetModel = that.getView().getModel("SUTOSetModel");
			var SUToArr = SUTOSetModel.getData().SUTOSetModel;
			//var validatedSU = "";
			//		for (var i = 0; i < SUToArr.length; i++) {
			//	if (SUToArr[i].DestinationSU === suVal) {
			//	validatedSU = SUToArr[i];
			validatedSUArr.push(SUToArr);
			var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
			that.labelCountTxtArr = labelCountTxt.split("/");
			var diffVal = "",
				labelCnt = "",
				oNextControl = "";
			diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
			if (Number(SUToArr.AvailableStock) >= diffVal) {
				that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
				labelCnt = that.labelCountTxtArr.join('/');
				that.getView().getModel('listModel').getData().qtyCount = labelCnt;
				that.getView().getModel('listModel').refresh();
				SUToArr.usedStock = diffVal;
			} else if (Number(SUToArr.AvailableStock) < diffVal) {
				that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + Number(SUToArr.AvailableStock);
				labelCnt = that.labelCountTxtArr.join('/');
				that.getView().getModel('listModel').getData().qtyCount = labelCnt;
				that.getView().getModel('listModel').refresh();
				SUToArr.usedStock = SUToArr.AvailableStock;
			}
			oNextControl = that.getView().byId("returnResIcontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
				oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
			util.handleScanStatus(oControl, "Success", oNextControl);
			that.handleFocus(that, oNextControl);

		},
		handleFocus: function (that, oControl) {
			if (sap.ui.Device.system.desktop) {
				jQuery.sap.delayedCall(500, that, function () {
					oControl.focus();
				}.bind(that));
			} else {
				jQuery.sap.delayedCall(500, that, function () {
					oControl.getParent().getItems()[oControl.getParent().getItems().length - 1].focus();
				}.bind(that));
			}
		},

		onListPress: function (oEvent) {
			// this.getView().setBusy(true);
			var icontab = this.getView().byId("returnResIcontab");
			this.index = oEvent.getSource().getBindingContextPath().split("/")[2];
			var oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			this.getView().getModel('listModel').getData()['selectedListItem'] = oListItem;
			this.getView().getModel('listModel').getData()['qtyCount'] = "0/" + Number(oListItem.OpenQuantity);
			this.getView().getModel('listModel').refresh();

			// this.getView().byId("btnScanReturnAgainstRes").setVisible(true);
			this.getView().byId("btnScanReturnAgainstRes").setVisible(true);
			this.getView().byId("binInfoBtn").setVisible(true);
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSaveReturnAgainstRes").setVisible(true);
			util.onNextIconTab(this, icontab);

			// var oModel = this.getOwnerComponent().getModel();
			// var aFilter = new sap.ui.model.Filter({
			// 	filters: [
			// 		new sap.ui.model.Filter("Material", "EQ", oListItem.Material),
			// 		new sap.ui.model.Filter("Plant", "EQ", oListItem.Plant),
			// 		new sap.ui.model.Filter("AvailableStock", "GT", 0),
			// 		// new sap.ui.model.Filter("SUNo", "EQ", "410000000003")
			// 	],
			// 	and: true
			// });
			// oModel.read("/SUValidateSet", {
			// 	filters: [aFilter],
			// 	success: function (oResponse) {
			// 		var obj = oResponse.results.filter(function (e) {
			// 			return e.SUNo === "230000000071";
			// 		});
			// 		this.getView().setBusy(false);
			// 		var availStock = obj[0].AvailableStock;
			// 		that.byId("issueQtyId").setValue(availStock);
			// 		var cnt;
			// 		if (availStock <= oListItem.OpenQuantity) {
			// 			cnt = availStock + "/" + oListItem.OpenQuantity;
			// 		} else {
			// 			cnt = oListItem.OpenQuantity + "/" + oListItem.OpenQuantity;
			// 		}
			// 		that.byId("issueAgResQtyCountId").setText(cnt);

			// 		// this.getView().getModel('detailModel').getData()['selectedItem'] = oListItem;
			// 		// this.getView().getModel('detailModel').getData()['selectedItem'].AvailableStock = 0;
			// 		// this.getView().getModel('detailModel').refresh();

			// 		// this.getView().byId("btnSaveReturnAgainstRes").setVisible(false);
			// 		this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			// 		var titleText = this.oResourceModel.getText("issueAgainstReserve_Title");
			// 		icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			// 		util.onNextIconTab(this, icontab);
			// 		//sap.ui.core.UIComponent.getRouterFor(this).navTo("TemplateDetail", {});

			// 	}.bind(this),
			// 	error: function (err) {
			// 		this.getView().setBusy(false);
			// 		console.log(err);
			// 	}.bind(this)
			// });

		},
		onSelectIconTab: function (oEvent) {
			var titleText;
			if (oEvent.getSource().getSelectedKey() === "Return_List") {
				oEvent.getSource().getItems()[1].setEnabled(false);
			}
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSaveReturnAgainstRes").setVisible(true);
				// titleText = this.oResourceModel.getText("issueAgnstOrd_issueAgnstOrd");
				// oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSaveReturnAgainstRes").setVisible(false);
				this.onClearPress();
				// titleText = this.oResourceModel.getText("issueAgnstOrd_orderList");
				// oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			}
		},

		onClearPress: function () {
			var that = this;
			this.ResArr = [];
			that.flagBinRAR = false;
			var listModel = this.getView().getModel('listModel');
			if (this.getView().byId("returnResIcontab").getSelectedKey() === "Return_List") {
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScanReturnAgainstRes").setVisible(false);

			}
			var totalQty = this.getView().getModel('listModel').getData()['selectedListItem']['OpenQuantity'];
			listModel.getData()['qtyCount'] = "0/" + Number(totalQty);
			listModel.getData().validatedSUArr = [];
			this.getView().getModel("listModel").refresh();
			this.getView().getModel('binModel').getData().items = [];
			this.getView().getModel('binModel').refresh();
			this.getView().getModel('SUTOSetModel').getData().SUTOSetModel = [];
			this.getView().getModel('SUTOSetModel').refresh();
			this.getView().byId("itemText").setValue(null);

			this.getView().byId("btnSaveReturnAgainstRes").setEnabled(false);
			var first = 0;
			var formEle = this.getView().byId("returnResIcontab").getItems()[1].getContent()[0].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var formElements = formEle[j].getFormElements();
			// 			var formElements = this.getView().byId("returnResIcontab").getItems()[1].getContent()[0].findElements()[0].getFormElements();
			for (var i = 0; i < formElements.length; i++) {
				if (formElements[i].getFields()[0].getItems()[1].getCustomData().length !== 0) {
					if (first === 0) {
						formElements[i].getFields()[0].getItems()[1].setEnabled(true);
						formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(false);
						first = 1;
						util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Scan", null);
					} else {
						formElements[i].getFields()[0].getItems()[1].setValue("");
						formElements[i].getFields()[0].getItems()[1].setEnabled(false);
						formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(false);
						util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Null", null);
					}
					formElements[i].getFields()[0].getItems()[1].setValue("");
					formElements[i].getFields()[0].getItems()[1].fireLiveChange();
				}
			}

		},
		onSave: function () {
			var that = this;
			var partialPostFlag = false;
			var errorMaintainFlag = true;
			var returnResIcontabId = this.byId("returnResIcontab");
			var btnClrId = this.getView().byId("btnclr");
			var btnSaveId = this.getView().byId("btnSaveReturnAgainstRes");
			if (that.flagBinRAR === true) {
				that.flagBinRAR = false;
				var saveFunc = function () {
					var listModel = that.getView().getModel('listModel');
					var validatedSUArr = that.getView().getModel('listModel').getData().validatedSUArr;
					var selectedListItem = that.getView().getModel('listModel').getData().selectedListItem;
					var reqDate = selectedListItem["PostingDate"].split(".");
					var qty = parseInt(this.getView().byId("issueAgResQtyCountId").getText().split("/")[0]);
					var reqDateFormated = reqDate[2] + "-" + reqDate[1] + "-" + reqDate[0];

					var data = listModel.getData().items;

					if (partialPostFlag == true) {
						var model = listModel.getData().items;
						var oModel = that.getOwnerComponent().getModel("oModelRAR").getData();
						for (var k in oModel.ReservationItemsSet) {
							if (oModel.ReservationItemsSet[k].Reservation == model[that.index].Reservation) {
								var Ind = k;
							}

						}
						for (var i in oModel.ReservationItemsSet[Ind].items) {
							if (that.getView().getModel('listModel').getData().selectedListItem.Reservation == oModel.ReservationItemsSet[Ind].Reservation) {
								for (var j in that.ResArr) {
									if (that.ResArr[j].suNo == oModel.ReservationItemsSet[Ind].items[i].SUNo) {
										oModel.ReservationItemsSet[Ind].items[i].AvailableStock = Number(oModel.ReservationItemsSet[Ind].items[i].AvailableStock) +
											Number(that.ResArr[j].qnty);
										var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
											'listModel').getData().qtyCount.split("/")[0])
										oModel.ReservationItemsSet[Ind].OpenQuantity = RemQnty+".000";
										// oModel.ReservationItemsSet[Ind].ItemText = itemText;
										if (oModel.ReservationItemsSet[Ind].items[i].AvailableStock == 0) {
											oModel.ReservationItemsSet[Ind].items.splice(i, 1);
										}
										that.getOwnerComponent().getModel('oModelRAR').refresh();

									}
								}

							}
						}
						var ind;
						var Issuemodel = that.getOwnerComponent().getModel("oModelIAR").getData();
						for (var k in Issuemodel.ReservationItemsSet) {
							if (Issuemodel.ReservationItemsSet[k].Material == model[that.index].Material) {
								// Issuemodel.ReservationItemsSet[k].OpenQuantity = Number(Issuemodel.ReservationItemsSet[k].OpenQuantity) + Number(that.getView()
								// 	.getModel(
								// 		'listModel').getData().qtyCount.split("/")[0]) + ".000";
								Issuemodel.ReservationItemsSet[k].Flag == false ? Issuemodel.ReservationItemsSet[k].Flag = "true" : Issuemodel.ReservationItemsSet[
									k].Flag;
								var ReturnInd = k;
							}

						}
						for (var j in Issuemodel.ReservationItemsSet[ReturnInd].items) {
							for (var k in oModel.ReservationItemsSet[Ind].items)
								if (Issuemodel.ReservationItemsSet[ReturnInd].items[j].SUNo == oModel.ReservationItemsSet[Ind].items[k].SUNo) {
									Issuemodel.ReservationItemsSet[ReturnInd].items[j].AvailableStock = oModel.ReservationItemsSet[Ind].items[k].AvailableStock;
									// Returnmodel[ind].items[j].usedStock = Number(Returnmodel[ind].items[j].usedStock) + Number(Tobj.items[k].usedStock)
								}
						}
						that.getOwnerComponent().getModel('oModelIAR').refresh();
						that.getView().getModel('listModel').getData().qtyCount.split("/")

						// btnClrId.setVisible(true);
						// btnSaveId.setVisible(true);
						that.onClearPress();
						sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
						sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
						var vmsg = sap.ui.getCore().TO + " " + "To has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
							"MatDoc has been created ";
									that.byId("totalCnt").setText("Total " + listModel.getData().items.filter(o=>o.Flag=="true").length + " items");

						util.showErrorDialog("success", vmsg, null);
						// var searchFieldCntrl = that.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
						// 					0].getFields()[0].getItems()[0];
						// 				searchFieldCntrl.setValue("");
						// 				searchFieldCntrl.fireLiveChange();
						// 				that.getView().byId("returnResIcontab").getParent().getCustomHeader().getContentLeft()[0].firePress();
						// 				that.getList();
						// returnResIcontabId.getItems()[1].setEnabled(false);
						// returnResIcontabId.setSelectedKey("order_List");
						// returnResIcontabId.fireSelect();
						// that.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						// 	0].getItems()[0].setValue("");
						// that.onListLiveSearch();
					}
					if (partialPostFlag == false) {
						var Ind;
						for (var i in listModel.getData().items) {
							if (listModel.getData().selectedListItem.Reservation == listModel.getData().items[i].Reservation) {
								var model = listModel.getData().items;
								// var itemText = that.getView().byId("itemText").getValue();
								for (var i in model[that.index].items) {
									if (that.getView().getModel('listModel').getData().selectedListItem.Reservation == model[that.index].Reservation) {
										for (var j in that.ResArr) {
											if (that.ResArr[j].suNo == model[that.index].items[i].SUNo) {
												model[that.index].items[i].AvailableStock = Number(model[that.index].items[i].AvailableStock) + Number(that.ResArr[j].qnty);
												var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
													'listModel').getData().qtyCount.split("/")[0])
												model[that.index].OpenQuantity = RemQnty+".000";
												// model[that.index].ItemText = itemText;
												if (model[that.index].items[i].AvailableStock == 0) {
													model[that.index].items[i].Flag = false;
													// model[that.index].items.splice(i, 1);
												}
												that.getView().getModel('listModel').refresh();

											}
										}

									}
								}
								// listModel.getData().items.splice(that.index, 1);
								listModel.refresh();
								
								// returnResIcontabId.getItems()[1].setEnabled(false);
								// returnResIcontabId.setSelectedKey("Issue_List");
								// returnResIcontabId.fireSelect();
								// that.byId("totalCnt").setText("Total " + listModel.getData().items.length + " items");
								// that.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
								// 	0].getItems()[0].setValue("");
								// that.onListLiveSearch();
							}
						}
                              
						var oModel = that.getOwnerComponent().getModel("oModelRAR").getData();
						for (var j in oModel.ReservationItemsSet) {
							if (listModel.getData().selectedListItem.Reservation == oModel.ReservationItemsSet[j].Reservation) {
								oModel.ReservationItemsSet[j].Flag = false;
								Ind=j;
								that.getOwnerComponent().getModel("oModelRAR").refresh();
							}
						}
						var ind;
						var Issuemodel = that.getOwnerComponent().getModel("oModelIAR").getData();
						for (var k in Issuemodel.ReservationItemsSet) {
							if (Issuemodel.ReservationItemsSet[k].Material == model[that.index].Material) {
								// Issuemodel.ReservationItemsSet[k].OpenQuantity = Number(Issuemodel.ReservationItemsSet[k].OpenQuantity) + Number(that.getView()
								// 	.getModel(
								// 		'listModel').getData().qtyCount.split("/")[0]) + ".000";
								// Issuemodel.ReservationItemsSet[k].Flag == false ? Issuemodel.ReservationItemsSet[k].Flag = "true" : Issuemodel.ReservationItemsSet[
								// 	k].Flag;
								var ReturnInd = k;
							}

						}
						for (var j in Issuemodel.ReservationItemsSet[ReturnInd].items) {
							for (var k in oModel.ReservationItemsSet[Ind].items)
								if (Issuemodel.ReservationItemsSet[ReturnInd].items[j].SUNo == oModel.ReservationItemsSet[Ind].items[k].SUNo) {
									Issuemodel.ReservationItemsSet[ReturnInd].items[j].AvailableStock = oModel.ReservationItemsSet[Ind].items[k].AvailableStock;
									// Returnmodel[ind].items[j].usedStock = Number(Returnmodel[ind].items[j].usedStock) + Number(Tobj.items[k].usedStock)
								}
						}
						that.getOwnerComponent().getModel('oModelIAR').refresh();
						btnClrId.setVisible(false);
								btnSaveId.setVisible(false);
								that.onClearPress();
								that.getList(false);
								sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
								sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
								var vmsg = sap.ui.getCore().TO + " " + "To has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
									"MatDoc has been created ";
								util.showErrorDialog("success", vmsg, null, function () {
									returnResIcontabId.getItems()[1].setEnabled(false);
									returnResIcontabId.setSelectedKey("Return_List");
									returnResIcontabId.fireSelect();
												that.byId("totalCnt").setText("Total " + listModel.getData().items.filter(o=>o.Flag=="true").length + " items");
									that.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
										0].getItems()[0].setValue("");
									that.onListLiveSearch();
								});

					}
					// listModel.getData().items.splice(that.index, 1);

					// for (var i = 0; i < data.length; i++) {
					// 	if (listModel.getData().validatedSUArr[0].SUNo == data[i].SUNo) {
					// 		data.splice(i, 1);
					// 		listModel.refresh();
					// 		btnClrId.setVisible(false);
					// 		btnSaveId.setVisible(false);
					// 		that.onClearPress();
					// 		var vmsg = "Issue reservation " + 1000005684 + " confirmed successfully.";
					// 		util.showErrorDialog("success", vmsg, null);
					// 		returnResIcontabId.getItems()[1].setEnabled(false);
					// 		returnResIcontabId.setSelectedKey("Issue_List");
					// 		returnResIcontabId.fireSelect();
					// 		that.byId("totalCnt").setText("Total " + data.length + " items");
					// 		that.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
					// 			0].getItems()[0].setValue("");
					// 		that.onListLiveSearch();
					// 		break;
					// 	}
					// }

					var oTempPostObj = {},
						oUrl = {};
					oUrl.normal = [];
					oTempPostObj.normal = [];
					// for (var i = 0; i < validatedSUArr.length; i++) {
					// 	oUrl.normal.push("/ReservationItemsSet(Reservation='" + selectedListItem.Reservation + "',ReservationItem='" + selectedListItem.ReservationItem +
					// 		"',RecordType='" + selectedListItem.RecordType + "')");
					// 	oTempPostObj.normal.push({
					// 		"Reservation": selectedListItem.Reservation,
					// 		"ReservationItem": selectedListItem.ReservationItem,
					// 		"RecordType": selectedListItem.RecordType,
					// 		"Material": selectedListItem.Material,
					// 		"ResvnItmRequiredQtyInBaseUnit": validatedSUArr[i].usedStock.toString(),
					// 		"BaseUnit": selectedListItem.BaseUnit,
					// 		"Plant": selectedListItem.Plant,
					// 		"StorageLocation": selectedListItem.StorageLocation,
					// 		"Bin": validatedSUArr[i].StorageBin,
					// 		"ResvnItmWithdrawnQtyInBaseUnit": validatedSUArr[i].usedStock.toString(),
					// 		"OpenQuantity": selectedListItem.OpenQuantity,
					// 		"ReqDate": reqDateFormated + "T06:30:00",
					// 		"FisInd": selectedListItem.FisInd,
					// 		"Batch": validatedSUArr[i].Batch,
					// 		"SpecStockInd": selectedListItem.SpecStockInd,
					// 		"Vendor": selectedListItem.Vendor,
					// 		"MaterialName": selectedListItem.MaterialName,
					// 		"UserID": selectedListItem.UserID,
					// 		"GRNo": validatedSUArr[i].GrNo,
					// 		"WhsNo": validatedSUArr[i].WhsNo,
					// 		"ToNum": selectedListItem.ToNum,
					// 		"StorageBin": validatedSUArr[i].StorageBin,
					// 		"OrderID": selectedListItem.OrderID,
					// 		"SalesOrder": selectedListItem.SalesOrder,
					// 		"MoveType": selectedListItem.MoveType,
					// 		"Customer": selectedListItem.Customer,
					// 		"CostCenter": selectedListItem.CostCenter,
					// 		"CostCenDes": selectedListItem.CostCenDes,
					// 		"ScanSUNo": validatedSUArr[i].SUNo,
					// 		"ReturnMsg": selectedListItem.ReturnMsg
					// 	});
					// }
					// var oDialog = util.showLoader();
					// oDialog.open();
					// oDialog.close();
					// util.postData.call(that, {
					// 	url: oUrl,
					// 	payload: oTempPostObj,
					// 	success: function (oResponse) {
					// 		oDialog.close();
					// 		if (oResponse.__batchResponses) {
					// 			if (oResponse.__batchResponses[0].response) {
					// 				var oResponseData = oResponse.__batchResponses[0].response.body;
					// 				var finalMsg = JSON.parse(oResponseData)["error"]["innererror"]["errordetails"][0]["message"];
					// 				util.showErrorDialog("success", finalMsg, null, function () {
					// 					//this.onStepClear(true);
					// 					this.onClearPress();
					// 					this.getSUTOSet(true);
					// 				}.bind(this), null, "Success");
					// 			} else if (oResponse.__batchResponses[0].message) {
					// 				var oError = JSON.parse(oResponse.__batchResponses[0].response.body);
					// 				var oErrMsg = null;
					// 				if (Number(oResponse.__batchResponses[0].response.statusCode) === 500 || Number(oResponse.__batchResponses[0].response.statusCode) ===
					// 					503) {
					// 					oErrMsg = oResponse.__batchResponses[0].message;
					// 				}
					// 				if (oError.error && !oErrMsg) {
					// 					oErrMsg = oError.error.message.value;
					// 				}
					// 				util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
					// 				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					// 					navigator.vibrate([200, 100, 200]);
					// 				}
					// 			}
					// 		}
					// 	}.bind(this),
					// 	error: function (oError) {
					// 		oDialog.close();
					// 		if (oError.headers["Content-Type"].split(";")[0] === "application/json") {
					// 			if (JSON.parse(oError.responseText)["error"]["message"].value) {
					// 				return;
					// 			}
					// 		} else {
					// 			if (errorMaintainFlag) {
					// 				errorMaintainFlag = false;
					// 				var oErrMsg = null;
					// 				if (Number(oError.statusCode) === 500 || Number(oError.statusCode) ===
					// 					503) {
					// 					oErrMsg = oError.message;
					// 				}
					// 				if (oError.error && !oErrMsg) {
					// 					oErrMsg = oError.error.message.value;
					// 				}
					// 				util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
					// 				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					// 					navigator.vibrate([200, 100, 200]);
					// 				}
					// 			}

					// 		}
					// 	}.bind(this)
					// }, "PUT");
				}.bind(this);
				var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
				var labelCountTxtArr = labelCountTxt.split("/");
				if (Number(labelCountTxtArr[0]) === Number(labelCountTxtArr[1])) {
					partialPostFlag = false;
					saveFunc();
				} else {
					var vMsg = this.oResourceModel.getText("returnAgnstOrd_isueQtyLessMsg");
					util.showErrorDialog("alert", vMsg, null, function (uthat, oAction) {
						if (oAction === "Ok") {
							partialPostFlag = true;
							saveFunc();
						} else {
							var oNextControl = that.getView().byId("returnResIcontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
								5].getFields()[0].getItems()[1];
							oNextControl.setValue('');
							oNextControl.setEnabled(true);
							util.handleScanStatus(oNextControl, "Scan");
							this.handleFocus(this, oNextControl);
						}
					}.bind(that), ["Ok", "Cancel"], "Alert");
				}
			} else {
				util.showErrorDialog("alert", "Please Enter the Storage Bin", null, function (uthat, oAction) {}.bind(that), ["Ok"], "Alert");
			}
		},

		// onSave: function () {
		// 	var that = this;
		// 	var partialPostFlag = false;
		// 	var returnResIcontabId = this.byId("returnResIcontab");
		// 	var btnClrId = this.getView().byId("btnclr");
		// 	var btnSaveId = this.getView().byId("btnSaveReturnAgainstRes");
		// 	var saveFunc = function () {
		// 		var listModel = that.getView().getModel('listModel');
		// 		var validatedSUArr = listModel.getData().validatedSUArr;
		// 		var selectedListItem = listModel.getData().selectedListItem;
		// 		var qty = listModel.getData()['qtyCount'].split("/")[0];
		// 		var reqDate = selectedListItem["ReqDate"].split(".");
		// 		var reqDateFormated = reqDate[2] + "-" + reqDate[1] + "-" + reqDate[0];

		// 		var data = listModel.getData().items;
		// 		for (var i = 0; i < data.length; i++) {
		// 			if (listModel.getData().validatedSUArr[0].SUNo == data[i].SUNo) {
		// 				data.splice(i, 1);
		// 				listModel.refresh();
		// 				btnClrId.setVisible(false);
		// 				btnSaveId.setVisible(false);
		// 				that.onClearPress();
		// 				var vmsg = "Return reservation " + 1000006826 + " confirmed successfully.";
		// 				util.showErrorDialog("success", vmsg, null);
		// 				returnResIcontabId.getItems()[1].setEnabled(false);
		// 				returnResIcontabId.setSelectedKey("Return_List");
		// 				returnResIcontabId.fireSelect();
		// 				that.byId("totalCnt").setText("Total " + data.length + " items");
		// 				that.getView().byId("returnResIcontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
		// 					0].getItems()[0].setValue("");
		// 				that.onListLiveSearch();
		// 				break;
		// 			}
		// 		}

		// 		var oTempPostObj = {},
		// 			oUrl = {};
		// 		oUrl.normal = [];
		// 		oTempPostObj.normal = [];
		// 		// for (var i = 0; i < validatedSUArr.length; i++) {
		// 		// 	oUrl.normal.push("/ReservationItemsSet(Reservation='" + selectedListItem.Reservation + "',ReservationItem='" + selectedListItem.ReservationItem +
		// 		// 		"',RecordType='" + selectedListItem.RecordType + "')");
		// 		// 	oTempPostObj.normal.push({
		// 		// 		"Reservation": selectedListItem.Reservation,
		// 		// 		"ReservationItem": selectedListItem.ReservationItem,
		// 		// 		"RecordType": selectedListItem.RecordType,
		// 		// 		"Material": selectedListItem.Material,
		// 		// 		"ResvnItmRequiredQtyInBaseUnit": selectedListItem.ResvnItmRequiredQtyInBaseUnit,
		// 		// 		"BaseUnit": selectedListItem.BaseUnit,
		// 		// 		"Plant": selectedListItem.Plant,
		// 		// 		"StorageLocation": selectedListItem.StorageLocation,
		// 		// 		"Bin": selectedListItem.Bin,
		// 		// 		"ResvnItmWithdrawnQtyInBaseUnit": validatedSUArr[i].usedStock.toString(),
		// 		// 		"OpenQuantity": selectedListItem.OpenQuantity,
		// 		// 		"ReqDate": reqDateFormated + "T06:30:00",
		// 		// 		"FisInd": selectedListItem.FisInd,
		// 		// 		"Batch": validatedSUArr[i].Batch,
		// 		// 		"SpecStockInd": selectedListItem.SpecStockInd,
		// 		// 		"Vendor": selectedListItem.Vendor,
		// 		// 		"MaterialName": selectedListItem.MaterialName,
		// 		// 		"UserID": selectedListItem.UserID,
		// 		// 		"GRNo": validatedSUArr[i].GrNo,
		// 		// 		"WhsNo": validatedSUArr[i].WhsNo,
		// 		// 		"ToNum": selectedListItem.ToNum,
		// 		// 		"StorageBin": validatedSUArr[i].StorageBin,
		// 		// 		"OrderID": selectedListItem.OrderID,
		// 		// 		"SalesOrder": selectedListItem.SalesOrder,
		// 		// 		"MoveType": selectedListItem.MoveType,
		// 		// 		"Customer": selectedListItem.Customer,
		// 		// 		"CostCenter": selectedListItem.CostCenter,
		// 		// 		"CostCenDes": selectedListItem.CostCenDes,
		// 		// 		"ScanSUNo": validatedSUArr[i].SUNo,
		// 		// 		"ReturnMsg": selectedListItem.ReturnMsg
		// 		// 	});
		// 		// }
		// 		// var oDialog = util.showLoader();
		// 		// oDialog.open();
		// 		// util.postData.call(that, {
		// 		// 	url: oUrl,
		// 		// 	payload: oTempPostObj,
		// 		// 	success: function (oResponse) {
		// 		// 		oDialog.close();
		// 		// 		if (oResponse.__batchResponses) {
		// 		// 			if (oResponse.__batchResponses[0].response) {
		// 		// 				var oResponseData = oResponse.__batchResponses[0].response.body;
		// 		// 				var finalMsg = JSON.parse(oResponseData)["error"]["innererror"]["errordetails"][0]["message"];
		// 		// 				util.showErrorDialog("success", finalMsg, null, function () {
		// 		// 					//this.onStepClear(true);
		// 		// 					that.onClearPress();
		// 		// 					that.getSUTOSet(true);
		// 		// 				}.bind(this), null, "Success");
		// 		// 			} else if (oResponse.__batchResponses[0].message) {
		// 		// 				var oError = JSON.parse(oResponse.__batchResponses[0].response.body);
		// 		// 				var oErrMsg = null;
		// 		// 				if (Number(oResponse.__batchResponses[0].response.statusCode) === 500 || Number(oResponse.__batchResponses[0].response.statusCode) ===
		// 		// 					503) {
		// 		// 					oErrMsg = oResponse.__batchResponses[0].message;
		// 		// 				}
		// 		// 				if (oError.error && !oErrMsg) {
		// 		// 					oErrMsg = oError.error.message.value;
		// 		// 				}
		// 		// 				util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
		// 		// 				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 		// 					navigator.vibrate([200, 100, 200]);
		// 		// 				}
		// 		// 			}
		// 		// 		}
		// 		// 	}.bind(this),
		// 		// 	error: function (oError) {
		// 		// 		oDialog.close();
		// 		// 		if (JSON.parse(oError.responseText)["error"]["message"].value) {
		// 		// 			return;
		// 		// 		} else {
		// 		// 			var oErrMsg = null;
		// 		// 			if (Number(oError.statusCode) === 500 || Number(oError.statusCode) ===
		// 		// 				503) {
		// 		// 				oErrMsg = oError.message;
		// 		// 			}
		// 		// 			if (oError.error && !oErrMsg) {
		// 		// 				oErrMsg = oError.error.message.value;
		// 		// 			}
		// 		// 			util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
		// 		// 			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 		// 				navigator.vibrate([200, 100, 200]);
		// 		// 			}
		// 		// 		}
		// 		// 	}.bind(this)
		// 		// }, "PUT");
		// 	};
		// 	var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
		// 	var labelCountTxtArr = labelCountTxt.split("/");
		// 	if (Number(labelCountTxtArr[0]) === Number(labelCountTxtArr[1])) {
		// 		partialPostFlag = false;
		// 		saveFunc();
		// 	} else {
		// 		var vMsg = this.oResourceModel.getText("issueAgnstOrd_isueQtyLessMsg");
		// 		util.showErrorDialog("alert", vMsg, null, function (uthat, oAction) {
		// 			if (oAction === "Ok") {
		// 				partialPostFlag = true;
		// 				saveFunc();
		// 			} else {
		// 				var oNextControl = that.getView().byId("returnResIcontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
		// 					5].getFields()[0].getItems()[1];
		// 				oNextControl.setValue('');
		// 				oNextControl.setEnabled(true);
		// 				util.handleScanStatus(oNextControl, "Scan");
		// 				this.handleFocus(this, oNextControl);
		// 			}
		// 		}.bind(that), ["Ok", "Cancel"], "Alert");
		// 	}
		// },
		scanerFunction: function () {
			try {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.registerBroadcastReceiver({
								filterActions: [
									sap.sAppId,
									"com.timad.internalwms"
								]
							},
							function (intent) {
								var oResult = intent.extras["com.symbol.datawedge.data_string"];
								if (oResult) {
									this.handleScannedBarcode(oResult);
								}
							}.bind(this));
					}
				}
			} catch (e) {
				console.log(e);
			}
		},
		handleBarcodeScan: function (iThis) {
			var that = this;
			try {
				cordova.plugins.barcodeScanner.scan(function (result) {
					//obj.text ,obj.cancelled
					if (result.text !== "" && !result.cancelled) {
						that.handleScannedBarcode(result.text);
					}
				});
			} catch (error) {
				var scanErrMsg = this.oResourceModel.getText("cameraScanErr");
				util.showErrorDialog("error", scanErrMsg);
			}
		},
		// scanerFunction: function () {
		// 	try {
		// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 			if (window.plugins.intentShim) {
		// 				window.plugins.intentShim.registerBroadcastReceiver({
		// 						filterActions: [
		// 							sap.sAppId,
		// 							"com.timad.internalwms"
		// 						]
		// 					},
		// 					function (intent) {
		// 						var oResult = intent.extras["com.symbol.datawedge.data_string"];
		// 						if (oResult) {
		// 							this.handleScannedBarcode(oResult);
		// 						}
		// 					}.bind(this));
		// 			}
		// 		}
		// 	} catch (e) {
		// 		var scanErrMsg = "Some error occured in laser scanning";
		// 		util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
		// 	}
		// },
		//@@handleScanedVal
		handleScannedBarcode: function (scannedValue) {
			if (this.byId("ReturnQuant").getEnabled() == true) {
				this.byId("ReturnQuant").setValue(scannedValue);
				this.byId("ReturnQuantBtn").firePress({
					query: scannedValue
				});

				return;
			}
			if (this.byId("frombin").getEnabled() == true) {
				this.byId("frombin").setValue(scannedValue);
				this.byId("frombinBtn").firePress({
					query: scannedValue
				});
				return;
			}
			//if any dialog open then close it.
			// InstanceManager.getOpenDialogs().forEach(function (f) {
			// 	f.close();
			// });
			// if (this.getView().byId("sampleicontab").getSelectedKey() === 'Issue_List') {
			// 	var listData = this.getView().getModel("listModel").getData()["items"];
			// 	if (listData.length > 0) {
			// 		this.suScan = true;
			// 		var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
			// 			0].getItems()[0];
			// 		srchField.setValue(parseInt(scannedValue, 10)).fireLiveChange();
			// 		this.getView().byId("sampleicontab").getItems()[0].getContent()[1].getItems()[0].firePress();
			// 	}
			// } else {
			// 	var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements();
			// 	for (var i = 0; i < sectionTab.length; i++) {
			// 		if (sectionTab[i].getFields()[0].getItems()[0].getSrc() !== "sap-icon://dummy") {
			// 			if (sectionTab[i].getFields()[0].getItems()[1].getEnabled() && sectionTab[i].getFields()[0].getItems()[1].getCustomData()[0].getKey() ===
			// 				"Laser" && sectionTab[i].getFields()[0].getItems()[1].getCustomData()[0].getValue() === "Yes") {
			// 				sectionTab[i].getFields()[0].getItems()[1].setValue(scannedValue).fireLiveChange();
			// 				sectionTab[i].getFields()[0].getItems()[1].fireSearch({
			// 					query: scannedValue
			// 				});
			// 				break;
			// 			}
			// 		}
			// 	}
			// }
		}

	});

});