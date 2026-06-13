sap.ui.define([
	"sap/ui/core/mvc/Controller",
	'sap/ui/core/Fragment',
	'sap/ui/core/Popup',
	"com/timad/internalwms/utils/util",
	"sap/ui/model/Filter",
	"sap/ui/model/json/JSONModel",
	"sap/m/Dialog"
], function (Controller, Fragment, Popup, util, Filter, JSONModel, Dialog) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.Print", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.drl.wms.DRLWMS.view.Print
		 */
		onInit: function () {
			// 	var oModel = new sap.ui.model.json.JSONModel("./model/Print.json");
			// this.getOwnerComponent().setModel(oModel);
			var that = this;
			that.ReprintData = [];
			that.PutAwayArray = [];
			that.cloneData = [];
			var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			oRouter.attachRoutePatternMatched(null, this.onRouteMatch.bind(this));

			var listModel = new JSONModel({
				items: []
			});
			this.getOwnerComponent().setModel(listModel, "listModel");

			var detailModel = new JSONModel({
				items: []
			});
			this.getOwnerComponent().setModel(detailModel, "detailModel");

			var filterModel = new JSONModel({
				sortItems: [],
				groupItems: [],
				filterItems: [],
				dateItem: [{
					datePicker: ""
				}]
			});
			this.getOwnerComponent().setModel(filterModel, "filterModel");
			this.grFlag = true;

			this.getView().addEventDelegate({
				onBeforeShow: function () {
					if (sap.ui.getCore().Clone === "true") {
						that.PutAwayArray = [];
						that.cloneData = [];
						sap.ui.getCore().Clone = "false";
					}

					var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
						0].getFields()[0].getItems()[0];
					searchFieldCntrl.setValue("");
					if (searchFieldCntrl.getDomRef() !== null) {
						searchFieldCntrl.getDomRef().children[0].children[0].value = "";
					}
					var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
						0].getFields()[0].getItems()[0];
					searchFieldCntrl.setValue("");
					if (searchFieldCntrl.getDomRef() !== null) {
						searchFieldCntrl.getDomRef().children[0].children[0].value = "";
					}

					//	this.getView().byId("sampleicontab").setSelectedKey("TabText1");
					//this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
					this.searchDateObj = {
						selectedDate: "",
						hasDate: false
					};
					if (this.grFlag) {
						this.getList();
					}
				}.bind(this)
			});
			//document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);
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

						that.getOwnerComponent().getRouter(that).navTo("Login");
						that.onClearPress();
						that.getView().byId("btnSave").setVisible(false);
						sap.ui.getCore().Clone = "false";
						//this.onClearPress();
						//this.getView().byId("barcode").setVisible(true);
						that.getView().byId("sampleicontab").setSelectedKey("TabText1");
						that.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
					}
				}
			});
		},
		getList: function () {

			var oModel = this.getOwnerComponent().getModel("oModelPrint");
			var listModel = this.getOwnerComponent().getModel('listModel');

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
					if (oModel.getData().GRItemsSet[i].Flag == "true") {
						oModel.getData().GRItemsSet[i].PostingDate = todayDate;
					} else {
						oModel.getData().GRItemsSet[i].PostingDate = "";

					}
				}
				this.getOwnerComponent().getModel("oModelPrint").refresh();
			}
			// if (todayDate.split(".")[0] == date.getDate() - 2) {
			// 	for (var i = 2; i < 3; i++) {
			// 		if (oModel.getData().GRItemsSet[i].Flag == "true") {
			// 			oModel.getData().GRItemsSet[i].PostingDate = todayDate;
			// 		} else {
			// 			oModel.getData().GRItemsSet[i].PostingDate = "";

			// 		}
			// 	}
			// 	this.getOwnerComponent().getModel("oModelPrint").refresh();
			// }
			if (todayDate.split(".")[0] == date.getDate()) {
				for (var i = 0; i < 2; i++) {
					if (oModel.getData().GRItemsSet[i].Flag == "true") {
						oModel.getData().GRItemsSet[i].PostingDate = todayDate;
					} else {
						oModel.getData().GRItemsSet[i].PostingDate = "";

					}
				}
				this.getOwnerComponent().getModel("oModelPrint").refresh();
			}
			// else{
			// 		oModel.getData().GRItemsSet[i].PostingDate = "";
			// }
			// ReservationItemsSet.forEach(function (obj) {
			// 	var formatedDate = dtFormat.format(obj.PostingDate);
			// 	var formatedDate1 = dtFormat.format(obj.DocumentDate);
			// 	obj["PostingDate"] = formatedDate;
			// 	obj["DocumentDate"] = formatedDate;
			// });
			var ReservationItemsSet = oModel.getData().GRItemsSet;
			var filteredd = ReservationItemsSet.filter(function (item) {
				return item.PostingDate === todayDate;
			});
			var listModel = new JSONModel({
				items: filteredd
			});
			this.getOwnerComponent().setModel(listModel, "listModel");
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
			this.getOwnerComponent().getModel("listModel").setSizeLimit(ReservationItemsSet.length);
			this.getOwnerComponent().getModel("listModel").refresh();
			this.viewSettingDlg();
		},

		getTodayDate: function (oEvent) {
			oEvent.getSource().setMaxDate(new Date());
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

		handleFromChange: function (oEvent) {
			if (oEvent.getSource().getValue()) {
				this.searchDateObj["hasDate"] = true;
				this.searchDateObj["selectedDate"] = oEvent.getSource().getValue();
			} else {
				this.searchDateObj["hasDate"] = false;
				this.searchDateObj["selectedDate"] = oEvent.getSource().getValue();
			}
		},

		poLinkPress: function (oEvent) {
			var object = this.getOwnerComponent().getModel("detailModel").getData().items[0];
			var oText = new sap.m.Text({
				text: object.PoText
			});
			var oDialog1 = new Dialog({
				title: "PO Text",
				type: sap.m.DialogType.Message,
				contentWidth: "100px",
				contentHeight: "auto",
				content: [oText],
				endButton: new sap.m.Button({
					text: "OK",
					press: function () {
						oDialog1.close();
						oDialog1.destroy(true);
					}
				})
			});
			oDialog1.open();
		},

		EPCGPressed: function (oEvent) {
			if (oEvent.getParameters().state === true) {
				this.getView().byId("feInstalDate").setVisible(true);
				this.getView().byId("btnSave").setEnabled(false);
			} else {
				this.getView().byId("feInstalDate").setVisible(false);
				this.getView().byId("btnSave").setEnabled(true);
			}
		},

		onNavBack: function (oEvent) {
			this.onResetEntries();
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "TabText1") {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				if (window.plugins) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.unregisterBroadcastReceiver();
					}
				}
			}
				util.navBack();
				this.grFlag = true;
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "TabText2") {
				//	this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				//this.onClearPress();
				//this.getView().byId("barcode").setVisible(true);
				this.getView().byId("sampleicontab").setSelectedKey("TabText1");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},

		handleChangeInstaDate: function (oEvent) {
			var instaldate = new Date(oEvent.getParameters().newValue);
			if (instaldate < this.getOwnerComponent().getModel("detailModel").getData().items[0].DocumentDate) {
				util.showErrorDialog("error", "Installation Date should be greater than GR Date", null, null, null, "Incorrect Date");
				oEvent.getSource().setValue("");
			} else {
				this.getView().byId("btnSave").setEnabled(true);
			}
		},

		//@@ to reset filter from viewSettingDialog
		handleResetFilter: function (oEvent) {
			var oList = this.getView().byId("sampleicontab").getItems()[0].getContent()[1];
			var oBinding = oList.getBinding("items");
			oBinding.filter([]);
		},

		getSUTOSet: function (MaterialDocument, MaterialDocumentItem) {
			this.getView().setBusy(true);
			var oModel = this.getOwnerComponent().getModel("oModelPrint");
			var SUModel = oModel.getData().SUTOSet;

			var filteredd = SUModel.filter(function (item) {
				return item.GRNo === MaterialDocument && item.GRItem === MaterialDocumentItem;
			});
			// var listModel = new JSONModel({
			// 	items: filteredd
			// });
			// this.getOwnerComponent().setModel(listModel, "listModel");

			this.getView().setBusy(false);
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: filteredd
			}), "SUSetModel");
			this.getOwnerComponent().getModel('SUSetModel').setSizeLimit(filteredd.length);

		},

		onSave: function () {
			var that = this;

			var errorMaintainFlag = true;
			this.successFlag = true;
			var object = this.getOwnerComponent().getModel("detailModel").getData().items[0];
			// var user = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0];
			var LSize = this.getView().byId("labelSize").getSelectedKey();
			var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "yyyy-MM-ddTHH:MM:SS"
			});
			var epcgdate, epcg;
			if (object.EPCG === true) {
				epcgdate = this.getView().byId("DPInstalDate").getDateValue();
				var temp = dtFormat.format(epcgdate);
				epcg = "x";
			} else {
				epcgdate = ""
				epcg = ""
			}
			var tempDate = dtFormat.format(new Date());
			var entrydate = tempDate.split("T")[0] + "T00:00:00";
			var temptime = tempDate.split("T")[1];
			var entrytime = "PT" + temptime.split(":")[0] + "H" + temptime.split(":")[1] + "M" + temptime.split(":")[2] + "S";
			var oLoader = util.showLoader();
			// oLoader.open();
			var oTempPostObj = {},
				oUrl = {};
			// oUrl.normal = "/PrintQRDataSet";
			oTempPostObj.normal = [];
			var SUmodeldata = this.getOwnerComponent().getModel('SUSetModel').getData().items;
			for (var i = 0; i < SUmodeldata.length; i++) {
				oTempPostObj.normal.push({
					"WhsNo": object.WhsNo,
					"suno": SUmodeldata[i].DestinationSU,
					"GRNo": object.MaterialDocument,
					"GRItem": object.MaterialDocumentItem,
					//"EntryDate": entrydate,
					//"EntryTime": entrytime,
					"printby": "",
					"barprint": true,
					"reprint": false,
					"repres": "",
					"epcg": epcg,
					"EPCGDate": temp,
					"LSize": LSize

				});
			}
			// if(object.PostingDate===""){
			// that.ReprintData[0].PostingDate=object.DocumentDate; 
			// }               
			// that.ReprintData.push(object);
			// this.jsondata1 = new sap.ui.model.json.JSONModel({
			// 	"GRItemsSet": that.ReprintData
			// });

			var oPutAway = this.getOwnerComponent().getModel("oModelPutAway").getData().PutAway;

			var filteredd = oPutAway.filter(function (item) {
				return item.MaterialDocument === object.MaterialDocument && item.MaterialDocumentItem === object.MaterialDocumentItem;
			});
			// var putAway= that.PutAwayArray.filter(function(res){return res.MaterialDocument === filteredd[0].MaterialDocument && res.MaterialDocumentItem === filteredd[0].MaterialDocumentItem;});
			//         if(putAway.length>0){
			filteredd[0].PostingDate = object.PostingDate;
			that.PutAwayArray.push(filteredd[0]);
			/**************************************************ReprintData************************************/

			var stringifyObjct = JSON.stringify(filteredd[0]);

			// }
			that.cloneData.push(JSON.parse(stringifyObjct));

			this.jsondata1 = new sap.ui.model.json.JSONModel({
				"PutAway": that.PutAwayArray
			});
			this.jsondata2 = new sap.ui.model.json.JSONModel({
				"Reprint": that.cloneData
			});

			this.getOwnerComponent().setModel(this.jsondata1, "oModelputAwayData");
			// if(this.getOwnerComponent().getModel("oModelReprint")===undefined){
			this.getOwnerComponent().setModel(this.jsondata2, "oModelReprint");
			this.getOwnerComponent().getModel("oModelReprint").refresh();
			// }else{
			// 	var model=this.getOwnerComponent().getModel("oModelReprint");
			// }
			this.getOwnerComponent().getModel("oModelputAwayData").refresh();
			var oModel = this.getOwnerComponent().getModel("oModelPrint");

			for (var i = 0; i < oModel.getData().GRItemsSet.length; i++) {
				if ((oModel.getData().GRItemsSet[i].MaterialDocumentItem === filteredd[0].MaterialDocumentItem) && (oModel.getData().GRItemsSet[i]
						.MaterialDocument === filteredd[0].MaterialDocument)) {
					oModel.getData().GRItemsSet[i].Flag = false;
					// break;
				}
			}
			this.getOwnerComponent().getModel("oModelPrint").refresh();

			// this.getOwnerComponent().getModel("oModelPrint").getData().GRItemsSet.splice(that.index, 1);
			// this.getOwnerComponent().getModel("oModelPrint").refresh();

			// oLoader.close();

			//if (oResponse.__batchResponses) {
			// if (oResponse.ReturnMsg) {

			if (this.successFlag) {
				this.showErrorDialog("success", "QR Label Printed ", null, null, null);

				this.successFlag = false;
			}

		},

		showErrorDialog: function (type, message, errorObj, callback, oControl, oState) {
			var title = "";
			var that = this;
			//var view = this.getView();
			if (type === "success") {
				title = "Success";
			} else if (type === "error") {
				title = "Error";
			} else if (type === "confirm") {
				title = "Confirm";
			} else if (type === "information") {
				title = "Information";
			}
			sap.m.MessageBox[type ? type : "show"](message, {
				title: title,
				details: errorObj ? errorObj : undefined,
				actions: type === "confirm" ? [sap.m.MessageBox.Action.YES, sap.m.MessageBox.Action.NO] : [sap.m.MessageBox.Action.CLOSE],
				onClose: function (action) {
					if (action === "YES" || action === "CLOSE") {
						that.getList();
						that.onResetEntries();
						that.getView().byId("btnSave").setVisible(false);
						//this.onClearPress();
						//	that.getView().byId("barcode").setVisible(true);
						that.getView().byId("sampleicontab").setSelectedKey("TabText1");
						that.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
						if (jQuery.type(callback) === "function") {
							callback("YES");

						}
					} else if (action === "NO") {
						callback("NO");
					}
				}
			});
		},
		//@@ to make view setting dialog from the data we have recived
		viewSettingDlg: function () {
			var listModel = this.getOwnerComponent().getModel('listModel');
			var filterModel = this.getOwnerComponent().getModel("filterModel");
			filterModel.getData().filterItems = [];
			filterModel.getData().sortItems = [];
			filterModel.getData().dateItem = [{
				datePicker: ""
			}];
			filterModel.refresh();
			var oMetaModel = this.getOwnerComponent().getModel();
			// var itemObj = oMetaModel.oMetadata.mEntityTypes["/GRItemsSet"].property;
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
				name: "SupplierName",
				sapLabel: "Supplier-Supplier Name"
			}, {
				name: "ReturnMsg"
			}];
			var keyArr = itemObj.map(function (obj) {
				return obj.name;
			});
			for (var i = 1; i < keyArr.length; i++) {
				// var oText = oMetaModel.getProperty("/#GRItems/" + keyArr[i] + "/@sap:label");
				var oText = itemObj[i].sapLabel;
				if (oText) {
					if (keyArr[i] === 'MaterialAndDesc' || keyArr[i] === 'SupplierName' ) {
						filterModel.getData().sortItems.push({
							name: oText,
							value: keyArr[i],
							selected: i === 1 ? true : false
						});
						// filterModel.getData().groupItems.push({
						//     name: oText,
						//     value: keyArr[i],
						//     selected: false
						// });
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
							value: dumArr,
							datePicker: ""
						});
					}
				}
			}
			filterModel.refresh();
		},

		handleCancel: function () {
			this.viewSettingDlg();
		},

		onQrCall: function () {
			this.grFlag = false;
			sap.printLabel = "Print";
			sap.LSize = this.getView().byId("labelSize").getSelectedKey();
			sap.ui.core.UIComponent.getRouterFor(this).navTo("QRCode", {});
		},

		onRouteMatch: function (oEvent) {
			//do something
		},

		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},

		onValidateData: function (oEvent) {
			var oControl = oEvent.getSource().getParent().getItems()[1];
			//var oNextControl = this.getView().byId();
			//if("Success"){
			oControl.setEnabled(false);
			oEvent.getSource().setEnabled(false);
			util.setBorderColor(oControl, "None");
			util.setBorderColor(oControl, "Success");
			if (oControl.getCustomData()[1].getValue() === "Save") {
				util.handleScanStatus(oControl, "Success", null);
				this.getView().byId("btnSave").setEnabled(true);
			} else {
				var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[oControl
					.getCustomData()[
						1].getValue()].getFields()[0].getItems()[1];
				util.handleScanStatus(oControl, "Success", oNextControl);
				if (sap.ui.Device.system.desktop) {
					jQuery.sap.delayedCall(500, this, function () {
						oNextControl.focus();
					});
				} else {
					jQuery.sap.delayedCall(500, this, function () {
						oNextControl.getParent().getItems()[oNextControl.getParent().getItems().length - 1].focus();
					});
				}
			}
			return;
			//if error
			util.handleScanStatus(oControl, "Error", null);
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				navigator.vibrate([200, 100, 200]);
			}
			var title = "Material :" + oControl.getValue();
			util.showErrorDialog("error", "Material entered is not correct", null, null, null, title);
			util.setBorderColor(oControl, "Error");
		},

		onListPress: function (oEvent) {
			var that = this;
			var oObj = oEvent.getSource().getBindingContext("listModel").getObject();
			that.index = oEvent.getSource().getBindingContext("listModel").getPath().split("/")[2];
			oObj["EPCG"] = false;
			this.getOwnerComponent().getModel("detailModel").setData({
				items: [oObj]
			});
			this.getOwnerComponent().getModel("detailModel").refresh();
			var icontab = this.getView().byId("sampleicontab");
			util.onNextIconTab(this, icontab);
			//	this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			this.getView().byId("labelSize").setSelectedKey("L");
			//	this.getView().byId("barcode").setVisible(false);
			this.getSUTOSet(oObj.MaterialDocument, oObj.MaterialDocumentItem);
		},

		onResetEntries: function () {
			this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			this.getView().byId("labelSize").setSelectedKey("L");
			// this.getView().byId("EPCG").setProperty("state",false);
			this.getView().byId("feInstalDate").setVisible(false);
			this.getView().byId("btnSave").setEnabled(true);
			this.getView().byId("DPInstalDate").setValue("");
		},

		onSelectIconTab: function (oEvent) {
			this.onResetEntries();
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				//	this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("barcode").setVisible(false);
				this.getView().byId("btnSave").setVisible(true);
			} else {
				//	this.getView().byId("btnclr").setVisible(false);
				//	this.getView().byId("barcode").setVisible(true);
				this.getView().byId("btnSave").setVisible(false);
			}
		},

		onClearPress: function () {
			/*var icontab = this.getView().byId("sampleicontab");
			var oIconTabitems = icontab.getItems();
			for (var cnt = 1; cnt < oIconTabitems.length; cnt++) {
				oIconTabitems[cnt].setEnabled(false);
			}*/
			var that = this;
			that.ReprintData = [];
			that.PutAwayArray = [];
			that.cloneData = [];
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				Reprint: []
			}), "oModelReprint");
			this.getOwnerComponent().getModel("oModelReprint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				PutAway: []
			}), "oModelputAwayData");
			this.getOwnerComponent().getModel("oModelputAwayData").refresh();

			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "listModel");
			this.getOwnerComponent().getModel("listModel").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "oModelPrint");
			this.getOwnerComponent().getModel("oModelPrint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "detailModel");
			this.getOwnerComponent().getModel("detailModel").refresh();
			var first = 0;
			// var formElements = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements();
			// for (var i = 0; i < formElements.length; i++) {
			// 	if (formElements[i].getFields()[0].getItems()[1].getCustomData().length !== 0) {
			// 		if (first === 0) {
			// 			formElements[i].getFields()[0].getItems()[1].setEnabled(true);
			// 			formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(true);
			// 			first = 1;
			// 			util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Scan", null);
			// 		} else {
			// 			formElements[i].getFields()[0].getItems()[1].setEnabled(false);
			// 			formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(false);
			// 			util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Null", null);
			// 		}
			// 		formElements[i].getFields()[0].getItems()[1].setValue();
			// 	}
			// }

		},

		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				this._oDialogs["Dialog"] = sap.ui.xmlfragment("com.timad.internalwms.Fragment.DialogFragPrint", this);
				this.getView().addDependent(this._oDialogs["Dialog"]);
				// Fragment.load({
				// 	name: "com.timad.internalwms.Fragment." + "DialogFragPrint",
				// 	controller: this
				// }).then(function (oDialog) {
				// 	this._oDialogs["Dialog"] = oDialog;
				// 	this.getView().addDependent(this._oDialogs["Dialog"]);
				/*if (fInit) {
					fInit(this._oDialogs["Dialog"]);
				}*/
				// opens the dialog
				this._oDialogs["Dialog"].open();
				// }.bind(this));
			} else {
				// opens the requested dialog
				this._oDialogs["Dialog"].open();
			}
		},
		onListLiveSearch: function (oEvent) {
			var searchObject = oEvent.getParameter("newValue");
			var table = this.getView().byId("sampleicontab").getItems()[0].getContent()[1];
			var binding = table.getBinding("items");

			if (!searchObject) {
				binding.filter([]);
			} else {
				binding.filter(new sap.ui.model.Filter({
					filters: [
						new sap.ui.model.Filter("MaterialDocument", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("PostingDate", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("SupplierName", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("MaterialName", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("QuantityInBaseUnit", sap.ui.model.FilterOperator.Contains, searchObject)
					]
				}));
			}
		}

		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.drl.wms.DRLWMS.view.Print
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.drl.wms.DRLWMS.view.Print
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.drl.wms.DRLWMS.view.Print
		 */
		//	onExit: function() {
		//
		//	}

	});

});