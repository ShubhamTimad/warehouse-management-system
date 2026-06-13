/*global datawedge:true*/
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/core/Fragment",
	"com/crave/bristlecone/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox",
	"sap/ui/core/format/DateFormat",
	"sap/ui/model/Filter",
	"sap/ui/core/routing/History"
], function (Controller, Fragment, util, InstanceManager, MessageBox, DateFormat, Filter, History) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.ordeRreturn", {

		onInit: function () {
			this.oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.getOwnerComponent().getRouter().getRoute("ordeRreturn").attachPatternMatched(this.onRouteMatch, this);
			//document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);

		},
		onNavBack: function (oEvent) {
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "order_List") {
				if (window.plugins.intentShim) {
					window.plugins.intentShim.unregisterBroadcastReceiver();
				}
				// util.navBack();
				var oHistory = History.getInstance();
				var sPreviousHash = oHistory.getPreviousHash();
				if (sPreviousHash !== undefined) {
					window.history.go(-1);
				}
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "IssueOrderKey") {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				this.getView().byId("sampleicontab").setSelectedKey("order_List");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}

			sap.ui.core.UIComponent.getRouterFor(this).navTo("menu");

		},
		//@@patternMatch
		onRouteMatch: function (oEvent) {
			// this.getView().setModel(new sap.ui.model.json.JSONModel({
			// 	SUTOSetModel:[
			// 		{
			// 		AvailableStock: "9",
			// 		StorageBin: "R001C"
			// 		}
			// 		]}), "SUTOSetModel");

			var day1 = new Date();
			day1.setDate(day1.getDate() - 2);
			var day2 = new Date();
			day2.setDate(day2.getDate() - 2);
			var day3 = new Date();
			day2.setDate(day3.getDate() - 3);

			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				ReservationItemsSet: [{
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: new Date(),
					Reservation: "1245789457",
					OrderID: "45463454635",
					Material: "54486486544",
					MaterialName: "Bolt & Nut He MS 1/2'* 2' L",
					OpenQuantity: 45,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000021",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000021",
					AvailableStock: "45",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: new Date(),
					Reservation: "1245789635",
					OrderID: "45463454524",
					Material: "54486486544",
					MaterialName: "Bush SS361 ID80 * OD100 * 100 L",
					OpenQuantity: 45,
					BaseUnit: "",
					CostCenter: "UOM",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000022",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000022",
					AvailableStock: "45",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: new Date(),
					Reservation: "124888635",
					OrderID: "45463454562",
					Material: "54486486550",
					MaterialName: "Bolt & Volt He MS 2/3'* 1/2' L",
					OpenQuantity: 45,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000023",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000023",
					AvailableStock: "45",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: new Date(),
					Reservation: "1246666635",
					OrderID: "45463454610",
					Material: "54486486520",
					MaterialName: "Nut He MS 3/2'* 2' L",
					OpenQuantity: 45,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000024",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000024",
					AvailableStock: "45",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day1,
					Reservation: "1245789555",
					OrderID: "45463454611",
					Material: "54486486654",
					MaterialName: "Bush & Nut He MS 1/2'* 2' L",
					OpenQuantity: 45,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000025",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000025",
					AvailableStock: "45",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day1,
					Reservation: "1244489635",
					OrderID: "45463454453",
					Material: "54486486400",
					MaterialName: "Nut He MS 3/2'* 1/2' L",
					OpenQuantity: 45,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000026",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000026",
					AvailableStock: "45",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day2,
					Reservation: "12457899995",
					OrderID: "45463454255",
					Material: "54486486333",
					MaterialName: "Bolt & Nut He MS 1/2'* 2' L",
					OpenQuantity: 20,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000027",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000027",
					AvailableStock: "20",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day3,
					Reservation: "1245788885",
					OrderID: "45463454205",
					Material: "54486486344",
					MaterialName: "Bolts MS 1/2'* 2' L",
					OpenQuantity: 60,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000028",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000028",
					AvailableStock: "60",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day3,
					Reservation: "1245789333",
					OrderID: "45463453535",
					Material: "54486482244",
					MaterialName: "Bush HD000 OD100 * ID80 L",
					OpenQuantity: 25,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000029",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000029",
					AvailableStock: "25",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day2,
					Reservation: "1245789888",
					OrderID: "45463454524",
					Material: "54486486111",
					MaterialName: "Bolt & Nut He MS 1/2'* 2' L",
					OpenQuantity: 10,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000030",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000030",
					AvailableStock: "10",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day1,
					Reservation: "1222289635",
					OrderID: "45463454222",
					Material: "54486486111",
					MaterialName: "Nuts DD MS 1/2'* 1/2' L",
					OpenQuantity: 30,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000031",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000031",
					AvailableStock: "30",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day3,
					Reservation: "1245454535",
					OrderID: "45463454547",
					Material: "54486482244",
					MaterialName: "Screws & Nuts OD MS 1/2'* 2' L",
					OpenQuantity: 80,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000032",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000032",
					AvailableStock: "80",
					StorageBin: "R001C"
				}, {
					MoveType: "262",
					UserID: "P90008886",
					ReqDate: day2,
					Reservation: "1247777635",
					OrderID: "45463453658",
					Material: "54486555544",
					MaterialName: "Bolt & Screw He MS 1 1/2'* 1/2' L",
					OpenQuantity: 70,
					BaseUnit: "",
					CostCenter: "",
					CCDesc: "",
					qtyCount: 5,
					SUNo: "456000000033",
					toBin: "",
					StoBin: "R001C",
					DestinationSU: "456000000033",
					AvailableStock: "70",
					StorageBin: "R001C"
				}]
			}));
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: [{
					PrintDone: true,
					camera_scan: true,
					laser_scan: true,
					multi_barcode_scan: true,
					plant: "2006",
					printer_mac_id: "",
					printer_type: "",
					purch_grp: "",
					purch_org: "",
					recv_pt: "",
					reprint: true,
					rfid_scan: true,
					sales_distchannel: "",
					sales_division: "",
					sales_org: "",
					ship_pt: "",
					str_loc: "FE07",
					userid: "P90008886",
					warehouse: "FE7"
				}]
			}), "UserDefaultModel");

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
			this.getView().byId("sampleicontab").setSelectedKey("order_List");
			var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
				0].getFields()[0].getItems()[0];
			searchFieldCntrl.setValue("");
			searchFieldCntrl.getDomRef().children[0].children[0].value = "";
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}

		},
		onLogout: function () {
			if (window.plugins.intentShim) {
				window.plugins.intentShim.unregisterBroadcastReceiver();
			}

			// util.onLogout();
		},
		//@@GRlistSearch
		onListLiveSearch: function (oEvent) {
			var searchObject = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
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
		//@@set max date as today's date in calender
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
		//@@ to reset filter from viewSettingDialog
		handleResetFilter: function (oEvent) {
			var oList = this.getView().byId("sampleicontab").getItems()[0].getContent()[1];
			var oBinding = oList.getBinding("items");
			oBinding.filter([]);
		},
		//@@ to handle confirm btn press from viewSettingDialog
		handleConfirm: function (oEve) {
			var that = this;
			var filFunc = function () {
				//filter item
				var list = that.getView().byId("sampleicontab").getItems()[0].getContent()[1];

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
		//@@ to make view setting dialog from the data we have recived
		viewSettingDlg: function () {
			var listModel = this.getView().getModel('listModel');
			var filterModel = this.getView().getModel("filterModel");
			filterModel.getData().filterItems = [];
			filterModel.getData().sortItems = [];
			filterModel.getData().dateItem = [{
				datePicker: ""
			}];
			filterModel.refresh();
			var oMetaModel = this.getOwnerComponent().getModel();
			// var itemObj = oMetaModel.oMetadata.mEntityTypes["/ReservationItemsSet"].property;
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
				// var oText = oMetaModel.getProperty("/#ReservationItems/" + keyArr[i] + "/@sap:label");
				var oText = itemObj[i].sapLabel;
				if (oText) {
					if (keyArr[i] === 'Material' || keyArr[i] === 'Reservation' || keyArr[i] === 'MaterialName' || keyArr[i] === 'OrderID') {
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
		//@@handle cancel event of view setting dlg
		handleCancel: function () {
			this.viewSettingDlg();
		},
		//@@to get list of GR
		getList: function (filFunc) {
			var oModel = this.getOwnerComponent().getModel();

			var listModel = this.getView().getModel('listModel');
			// this.getView().setBusy(true);
			var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "yyyy-MM-ddTHH:mm:ss"
			});
			var todayDate = dtFormat.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat.format(new Date(this.searchDateObj["selectedDate"]));
			}
			var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			var ReservationItemsSet = oModel.getData().ReservationItemsSet;
			// var filters = [new sap.ui.model.Filter("MoveType", "EQ", '262'),
			// 		new sap.ui.model.Filter("UserID", "EQ", userId),
			// 		new sap.ui.model.Filter("ReqDate", "EQ", todayDate)
			// 	];
			// ReservationItemsSet.filter(filters);

			var filteredd = ReservationItemsSet.filter(function (item) {
				if (item.MoveType == "262" || item.UserID == userId || item.ReqDate == todayDate) {
					return item;
				}

			});

			var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "dd.MM.yyyy"
			});
			filteredd.forEach(function (obj) {
				var formatedDate = dtFormat1.format(obj.ReqDate);
				obj.ReqDate = formatedDate;
			});

			listModel.getData()["items"] = filteredd;
			listModel.refresh();
			listModel.setSizeLimit(filteredd.length);
			this.viewSettingDlg();

			// oModel.read("/ReservationItemsSet", {
			// filters: [new sap.ui.model.Filter("MoveType", "EQ", '262'),
			// 	new sap.ui.model.Filter("UserID", "EQ", userId),
			// 	new sap.ui.model.Filter("ReqDate", "EQ", todayDate)
			// ],
			// 	success: function (oResponse) {
			// 		this.getView().setBusy(false);
			// var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
			// 	pattern: "dd.MM.yyyy"
			// });
			// oResponse.results.forEach(function (obj) {
			// 	var formatedDate = dtFormat1.format(obj.ReqDate);
			// 	obj["ReqDate"] = formatedDate;
			// });
			// listModel.getData()["items"] = oResponse.results;
			// listModel.refresh();
			// listModel.setSizeLimit(oResponse.results.length);
			// this.viewSettingDlg();
			// 	}.bind(this),
			// 	error: function (err) {
			// 		this.getView().setBusy(false);
			// 		var oErrMsg = null;
			// 		if ([500, 503, 502].indexOf(Number(err.statusCode)) !== -1) {
			// 			oErrMsg = err.message;
			// 		}
			// 		if (Number(err.statusCode) === 403) {
			// 			oErrMsg = err.responseText;
			// 		}
			// 		if (err.responseText && !oErrMsg) {
			// 			oErrMsg = JSON.parse(err.responseText).error.message.value;
			// 		}
			// 		util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
			// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// 			navigator.vibrate([200, 100, 200]);
			// 		}
			// 	}.bind(this)
			// });
		},
		//@@inputLiveChange
		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},
		//@@toSetValidBinData2Model
		bindBin: function (result) {
			// result[0].toBin = "";
			result.toBin = "";
			// var SUBin = this.getView().getModel("SUTOSetModel").getData()["SUTOSetModel"][0]["StorageBin"];
			var SUBin = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageBin;
			if (result.StoBin === SUBin) {
				this.getView().getModel("binModel").getData()["items"].push(result);
				this.getView().getModel("binModel").refresh();
				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
				validatedSUArr.ScanBin = result.StoBin;
				// var SUTOSetModel = this.getView().getModel("SUTOSetModel");
				// var SUToArr = SUTOSetModel.getData().SUTOSetModel;
				// validatedSUArr.push(SUToArr);
				// validatedSUArr[validatedSUArr.length - 1]["ScanBin"] = result.StoBin;
			} else {
				return "fail";
			}
		},
		//@@setValidSUData
		bindSUTO: function (oResponse) {
			this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = oResponse;
			this.getView().getModel('SUTOSetModel').refresh();
		},
		onValidateSUBtn: function (oEvent) {
			var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
			sectionTab[5].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});
		},
		onValidateBinBtn: function (oEvent) {
			var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
			sectionTab[6].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});
		},
		onValidateDataBin: function (oEvent) {
			if (oEvent.getParameters().query.trim()) {
				var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				if (oControl.getCustomData()[2]) {
					oDialog.open();
					var url, filters = [];
					if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
						var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
						var atemp = stemp.split(",");
						// 	for (var i = 0; i < atemp.length; i++) {
						// 		if (i === 0) {
						// 			filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue().trim()));
						// 		} else {
						// 			switch (atemp[i]) {
						// 			case "Material":
						// 				filters.push(
						// 					new sap.ui.model.Filter(
						// 						atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Material
						// 					));
						// 				break;
						// 			case "Plant":
						// 				filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0]
						// 					.plant));
						// 				break;
						// 			case "AvailableStock":
						// 				filters.push(new sap.ui.model.Filter(atemp[i], "GT", 0));
						// 				break;
						// 			case "StorageType":
						// 				filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageType));
						// 				break;
						// 			}
						// 		}
						// 	}
					}

					// var sValue = this.getView().byId("quantVal").getValue();
					var sValue = oEvent.getSource().getValue();
					sValue = sValue.replace(/[ ,]+/g, "%20").toUpperCase();
					oDialog.close();
					var data = [];
					data.push(this.getView().getModel("listModel").getData().selectedListItem);
					var results = [];
					for (var i = 0; i < data.length; i++) {
						// if (sValue === "00100000424500100041-13797" || sValue === "00100000424500100041-13798" || sValue === "00100000424500100041-13799") {
						var bin, serial, mat, toBin, StoBin;
						// if (sValue === "00100000424500100041-13798") {
						if (sValue == data[i].StoBin) {
							results = data[i];
							// sap.ui.getCore().sVal2 = sValue;
							if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
								var status = this.bindBin(results);
								if (status === "fail") {
									util.handleScanStatus(oControl, "Error", null);
									if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
										navigator.vibrate([200, 100, 200]);
									}
									var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
									var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
									util.showErrorDialog("error", sText, null, null, null, title);
									util.setBorderColor(oControl, "Error");
									return;
								}
							}
							oControl.setEnabled(false);
							oButton.setEnabled(false);
							util.setBorderColor(oControl, "None");
							util.setBorderColor(oControl, "Success");
							if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
								this.getView().byId("btnSave").setEnabled(false);
								this.bindSUTO(results);
							}
							this.bindBin(results);
							if (oControl.getCustomData()[1].getValue() === "Save") {
								util.handleScanStatus(oControl, "Success", null);
								this.getView().byId("btnSave").setEnabled(true);
							} else {
								// var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
								// 	oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
								// util.handleScanStatus(oControl, "Success", oNextControl);
								// this.handleFocus(this, oNextControl);
								this.validateSU(oControl);
								break;
							}
						} else {
							sap.m.MessageToast.show("Bin is not valid");
						}
					}
				} else {
					if (oControl.getCustomData()[1].getValue() === "Save") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSave").setEnabled(true);
					} else {
						var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
							oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
						this.handleFocus(this, oNextControl);
					}
				}
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}
		},
		//@@toValidateData
		onValidateData: function (oEvent) {
			if (oEvent.getParameters().query.trim()) {
				var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				if (oControl.getCustomData()[2]) {
					oDialog.open();
					var url, filters = [];
					if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
						var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
						var atemp = stemp.split(",");
						for (var i = 0; i < atemp.length; i++) {
							if (i === 0) {
								filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue().trim()));
							} else {
								// switch (atemp[i]) {
								// case "Material":
								// 	filters.push(
								// 		new sap.ui.model.Filter(
								// 			atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Material
								// 		));
								// 	break;
								// case "Plant":
								// 	filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0]
								// 		.plant));
								// 	break;
								// case "AvailableStock":
								// 	filters.push(new sap.ui.model.Filter(atemp[i], "GT", 0));
								// 	break;
								// case "StorageType":
								// 	filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageType));
								// 	break;
								// }
							}
						}
					}

					var sValue = this.getView().byId("quantVal").getValue();
					sValue = sValue.replace(/[ ,]+/g, "%20").toUpperCase();
					oDialog.close();
					// var data = this.getView().getModel("listModel").getData().items;
					var data = [];
					data.push(this.getView().getModel("listModel").getData().selectedListItem);
					var results = [];
					for (var i = 0; i < data.length; i++) {
						// if (sValue === "00100000424500100041-13797" || sValue === "00100000424500100041-13798" || sValue === "00100000424500100041-13799") {
						var bin, serial, mat, toBin, StoBin;
						// if (sValue === "00100000424500100041-13798") {
						if (sValue == data[i].SUNo) {
							bin = "X";
							serial = "";
							mat = "MAT02";
							toBin = "";
							StoBin = "";
							results = data[i];
							sap.ui.getCore().sVal2 = sValue;
							if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
								var status = this.bindBin(results);
								if (status === "fail") {
									util.handleScanStatus(oControl, "Error", null);
									if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
										navigator.vibrate([200, 100, 200]);
									}
									var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
									var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
									util.showErrorDialog("error", sText, null, null, null, title);
									util.setBorderColor(oControl, "Error");
									return;
								}
							}
							oControl.setEnabled(false);
							oButton.setEnabled(false);
							util.setBorderColor(oControl, "None");
							util.setBorderColor(oControl, "Success");
							if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
								this.getView().byId("btnSave").setEnabled(false);
								this.bindSUTO(results);
								oControl.setValue(this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.AvailableStock);
							}
							// if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							this.bindBin(results);
							// }
							if (oControl.getCustomData()[1].getValue() === "Save") {
								util.handleScanStatus(oControl, "Success", null);
								this.getView().byId("btnSave").setEnabled(true);
							} else {
								// var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
								// 	oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
								// util.handleScanStatus(oControl, "Success", oNextControl);
								// this.handleFocus(this, oNextControl);
								this.validateSU(oControl);
								break;
							}

						} else {
							sap.m.MessageToast.show("Su Number is not valid");
							// MessageBox.error("SUNumber is not valid",{
							// 	actions:[MessageBox.Action.ClOSE],
							// 	onClose: function (sAct){
							// 	sAct.close();
							// 	}

							// });
							// MessageBox.warning("SUNumber is not valid");
						}
					}
				} else {
					if (oControl.getCustomData()[1].getValue() === "Save") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSave").setEnabled(true);
					} else {
						var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
							oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
						this.handleFocus(this, oNextControl);
					}
				}
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}
		},
		//@@toValidateSU
		validateSU: function (oControl) {
			var that = this;
			var suVal = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.SUNo;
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
			validatedSUArr.push(SUToArr);
			// validatedSUArr.push(SUToArr[0]);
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
			} else if (Number(SUToArr.AvailableStock) < diffVal) {
				that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + Number(SUToArr.AvailableStock);
				labelCnt = that.labelCountTxtArr.join('/');
				that.getView().getModel('listModel').getData().qtyCount = labelCnt;
				that.getView().getModel('listModel').refresh();
			}
			oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
				oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
			util.handleScanStatus(oControl, "Success", oNextControl);
			that.handleFocus(that, oNextControl);
		},
		//@@toSetFocus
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
		//@@toGetSUTOSetData

		//@@handleSelectListItem
		onListPress: function (oEvent) {
			var icontab = this.getView().byId("sampleicontab");
			var oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			this.getView().getModel('listModel').getData()['selectedListItem'] = oListItem;
			this.getView().getModel('listModel').getData()['qtyCount'] = "0/" + Number(oListItem.OpenQuantity);
			this.getView().getModel('listModel').refresh();

			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			//this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			// var titleText = this.oResourceModel.getText("supplierReturn_return");
			// icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			util.onNextIconTab(this, icontab);
		},
		//@@handleIconTabSelection
		onSelectIconTab: function (oEvent) {
			//var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				// titleText = this.oResourceModel.getText("issueAgnstOrd_issueAgnstOrd");
				// oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
				// titleText = this.oResourceModel.getText("issueAgnstOrd_orderList");
				// oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			}
		},
		//@@toClearAllValues
		onClearPress: function () {
			var listModel = this.getView().getModel('listModel');
			var totalQty = this.getView().getModel('listModel').getData()['selectedListItem']['OpenQuantity'];
			listModel.getData()['qtyCount'] = "0/" + Number(totalQty);
			this.getView().getModel("listModel").refresh();
			this.getView().getModel('binModel').getData()['items'] = [];
			this.getView().getModel('binModel').refresh();
			this.getView().getModel('SUTOSetModel').getData().SUTOSetModel = "";
			this.getView().getModel('SUTOSetModel').refresh();
			listModel.getData().validatedSUArr = [];

			this.getView().byId("btnSave").setEnabled(false);
			var first = 0;
			var formElements = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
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
		//@@postingData
		onSave: function () {
			var listModel = this.getView().getModel("listModel");
			var sampleicontabId = this.byId("sampleicontab");
			var btnClrId = this.getView().byId("btnclr");
			var btnSaveId = this.getView().byId("btnSave");

			var that = this;
			var saveFunc = function () {
				var validatedSUArr = that.getView().getModel('listModel').getData().validatedSUArr;
				var scanedBin = that.getView().getModel("binModel").getData().items[0].StoBin;
				var tempArr = [];
				var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
					pattern: "yyyy-MM-ddTHH:mm:ss"
				});
				MessageBox.confirm("Are you sure to return order?", {
					onClose: function (sBtn) {
						if (sBtn == MessageBox.Action.OK) {
							var data = listModel.getData().items;
							for (var i = 0; i < data.length; i++) {
								if (listModel.getData().validatedSUArr[0].SUNo == data[i].SUNo) {
									data.splice(i, 1);
									listModel.refresh();
									btnClrId.setVisible(false);
									btnSaveId.setVisible(false);
									that.onClearPress();
									util.showErrorDialog("success", null, "TO " + 1000006826 + " confirmed successfully.", null, function () {
										// this.onStepClear(true);
									}.bind(this), null, null);
									sampleicontabId.getItems()[1].setEnabled(false);
									sampleicontabId.setSelectedKey("order_List");
									sampleicontabId.fireSelect();
									break;
								}
							}

						} else if (sBtn == MessageBox.Action.CANCEL) {

						}
					}
				});

			};
			var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
			var labelCountTxtArr = labelCountTxt.split("/");
			if (Number(labelCountTxtArr[0]) === Number(labelCountTxtArr[1])) {
				saveFunc();
			} else {
				var vMsg = this.oResourceModel.getText("Return Qty is less than Requested Qty");
				util.showErrorDialog("alert", vMsg, null, function (uthat, oAction) {
					if (oAction === "OK") {
						saveFunc();
					} else {
						var oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
							5].getFields()[0].getItems()[1];
						oNextControl.setValue('');
						oNextControl.setEnabled(true);
						util.handleScanStatus(oNextControl, "Scan");
						this.handleFocus(this, oNextControl);
					}
				}.bind(that), ["Ok", "Cancel"]);
			}

		},
		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				Fragment.load({
					name: "com.crave.bristlecone.Fragment.Dialog",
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
		},
		//@@toGetCameraScanVal
		handleBarcodeScan: function () {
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
		scanerFunction: function () {
			try {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.registerBroadcastReceiver({
								filterActions: [
									sap.sAppId,
									"com.crave.bristlecone"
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
		//@@toGetLaserScanVal
		handleLaserScan: function () {
			var that = this;
			try {
				if (window.datawedge) {
					datawedge.start("");
					datawedge.registerForBarcode(function (result) {
						if (result) {
							that.handleScannedBarcode(result.barcode);
						}
					});
				}
			} catch (error) {
				var scanErrMsg = this.oResourceModel.getText("laserScanErr");
				util.showErrorDialog("error", scanErrMsg);
			}
		},
		//@@handleScanedVal
		handleScannedBarcode: function (scannedValue) {
			//if any dialog open then close it.
			InstanceManager.getOpenDialogs().forEach(function (f) {
				f.close();
			});
			if (this.getView().byId("sampleicontab").getSelectedKey() === 'GR_List') {
				var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
					0].getItems()[0];
				srchField.setValue(scannedValue).fireLiveChange();
				this.getView().byId("sampleicontab").getItems()[0].getContent()[1].getItems()[0].firePress();
			} else {
				var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
				for (var i = 0; i < sectionTab.length; i++) {
					if (sectionTab[i].getFields()[0].getItems()[0].getSrc() !== "sap-icon://dummy") {
						if (sectionTab[i].getFields()[0].getItems()[1].getEnabled() && sectionTab[i].getFields()[0].getItems()[1].getCustomData()[0].getKey() ===
							"Laser" && sectionTab[i].getFields()[0].getItems()[1].getCustomData()[0].getValue() === "Yes") {
							sectionTab[i].getFields()[0].getItems()[1].setValue(scannedValue).fireLiveChange();
							sectionTab[i].getFields()[0].getItems()[1].fireSearch({
								query: scannedValue
							});
							break;
						}
					}
				}
			}
		}

	});

});