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

	return Controller.extend("com.timad.internalwms.controller.RePrint", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.drl.wms.DRLWMS.view.RePrint
		 */
		onInit: function () {
			// var jsondata = new sap.ui.model.json.JSONModel(sap.ui.require.toUrl("com/crave/bristlecone/model") + "/RePrint.json");
			// 		// );
			// 		this.getOwnerComponent().setModel(jsondata);
			var that = this;

			var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			oRouter.attachRoutePatternMatched(null, this.onRouteMatch.bind(this));
			// var listModelReprint = new JSONModel({
			// 	items: []
			// });
			// this.getView().setModel(listModelReprint, "listModelReprint");

			var detailModel = new JSONModel({
				items: []
			});
				this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
					items: []
				}), "listModelReprint");
				this.getOwnerComponent().getModel("listModelReprint").refresh();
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
			this.searchDateObj = {
				selectedDate: "",
				hasDate: false
			};
			var that = this;
			this.getView().addEventDelegate({
				onBeforeShow: function () {
			// 		if (sap.ui.getCore().Clone ==="true") {
			// 			this.getView().setModel(new sap.ui.model.json.JSONModel({
			// 		items: []
			// 	}), "listModelReprint");
			// 	this.getView().getModel("listModelReprint").refresh();
			// 		this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
			// 	Reprint: []
			// }), "oModelReprint");
			// this.getOwnerComponent().getModel("oModelReprint").refresh();
			// 		}
					//	this.getView().byId("sampleicontab").setSelectedKey("TabText1");
					//	this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
					// var oDialog = util.showLoader();
					var searchFieldCntrl = that.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
						0].getFields()[0].getItems()[0];
					searchFieldCntrl.setValue("");
					if (searchFieldCntrl.getDomRef() !== null) {
						searchFieldCntrl.getDomRef().children[0].children[0].value = "";
					}
					//	oDialog.open();

					if (this.grFlag) {
						this.getList();
					}
					that.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
						items: ""
					}), "reasonModel");

					//document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);
				}.bind(this)
			});

		},
		onLogout: function () {
			var that = this;
				sap.m.MessageBox.show("Do you want to Logout?", {
				icon: sap.m.MessageBox.Icon.QUESTION,
				title: "Confirm",
				actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
				onClose: function (oAction) {
					if (oAction == "OK") {
					
						that.getOwnerComponent().getRouter(that).navTo("Login");
						that.onClearPress();
						sap.ui.getCore().Clone="false" ;
						 that.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "listModelReprint");
			that.getOwnerComponent().getModel("listModelReprint").refresh();
					}
				}
			});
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
					text: "Ok",
					press: function () {
						oDialog1.close();
						oDialog1.destroy(true);
					}
				})
			});
			oDialog1.open();
		},

		getList: function () {
			var oModel = this.getOwnerComponent().getModel("oModelReprint");
			var listModelReprint = this.getOwnerComponent().getModel('listModelReprint');

			var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "dd.MM.yyyy"
			});
			var todayDate = dtFormat1.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat1.format(new Date(this.searchDateObj["selectedDate"]));
			}
			// 			var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			if (oModel !== undefined) {
				var ReservationItemsSet = oModel.getData().Reprint;

				var filteredd = ReservationItemsSet.filter(function (item) {
					return item.PostingDate === todayDate;
				});
				if (filteredd.length > 0) {
					listModelReprint.getData()["items"] = filteredd;

					listModelReprint.refresh();
					listModelReprint.setSizeLimit(filteredd.length);
				}
			}
			this.viewSettingDlg();

			// 	var oDialog = util.showLoader();
			// // var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
			//          //     pattern: "yyyy-MM-ddTHH:mm:ss"
			//          // });
			//          var todayDate = util.formatDateS(new Date());
			//          if (this.searchDateObj["selectedDate"]) {
			//              todayDate = util.formatDateS(new Date(this.searchDateObj["selectedDate"]));
			//          }
			// 	var user = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			// 	var aFilter1 = new sap.ui.model.Filter({
			// 		filters: [
			// 			new sap.ui.model.Filter("CreationDate", "EQ", todayDate),
			// 			new sap.ui.model.Filter("UserID", "EQ", user),
			// 			new sap.ui.model.Filter("ReprintDone", "EQ", false), //aFilter
			// 			new sap.ui.model.Filter("GoodsMovementType", "NE", '161')
			// 		],
			// 		and: true
			// 	});
			// 	oDialog.open();
			// 	util.readData.call(this, {
			// 		url: "/GRItemsSet",
			// 		/*filters: [new sap.ui.model.Filter([
			// 			new sap.ui.model.Filter("GoodsMovementType", sap.ui.model.FilterOperator.EQ, "101"),
			// 			new sap.ui.model.Filter("PostingDate", sap.ui.model.FilterOperator.EQ, "2020-07-04T00:00:00"),
			// 			new sap.ui.model.Filter("GoodsMovementType", sap.ui.model.FilterOperator.EQ, "105")
			// 		], true)],*/
			// 		filters: [aFilter1],
			// 		success: function (oResponse) {

			// 			var resArr = [];
			// 			oResponse.results.forEach(function (item) {
			// 				var i = resArr.findIndex(x => x.MaterialDocument == item.MaterialDocument && x.MaterialDocumentItem == item.MaterialDocumentItem);
			// 				if (i <= -1) {
			// 					resArr.push(item);
			// 				}
			// 			});

			// 			oDialog.close();
			// 			var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
			// 				pattern: "dd.MM.yyyy"
			// 			});
			// 			resArr.forEach(function (obj) {
			// 				var formatedDate = dtFormat.format(obj.PostingDate);
			// 				var formatedDate1 = dtFormat.format(obj.DocumentDate);
			// 				obj["PostingDate"] = formatedDate;
			// 				obj["DocumentDate"] = formatedDate;
			// 			});

			// 			var listModelReprint = new JSONModel({
			// 				items: resArr
			// 			});
			// 			this.getOwnerComponent().setModel(listModelReprint, "listModelReprint");

			// 			// this.getOwnerComponent().getModel("listModelReprint").setData({
			// 			// 	items: oResponse.results
			// 			// });
			// 			this.getOwnerComponent().getModel("listModelReprint").setSizeLimit(oResponse.results.length);
			// 			this.getOwnerComponent().getModel("listModelReprint").refresh();
			// 			this.viewSettingDlg();
			// 		}.bind(this),
			// 		error: function (oError) {
			// 			oDialog.close();
			// 			var oErrMsg = null;
			// 			if (Number(oError.statusCode) === 500 || Number(oError.statusCode) ===
			// 				503) {
			// 				oErrMsg = oError.message;
			// 			}
			// 			if (oError.error && !oErrMsg) {
			// 				oErrMsg = oError.error.message.value;
			// 			}
			// 			util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
			// 			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// 				navigator.vibrate([200, 100, 200]);
			// 			}
			// 		}
			// 	});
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

		//@@ to handle confirm btn press from viewSettingDialog

		getSUTOSet: function (MaterialDocument, MaterialDocumentItem) {
			this.getView().setBusy(true);
			var oModel = this.getOwnerComponent().getModel("oModelPrint");
			var SUModel = oModel.getData().SUTOSet;

			var filteredd = SUModel.filter(function (item) {
				return item.GRNo === MaterialDocument && item.GRItem === MaterialDocumentItem;
			});
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: filteredd
			}), "SUSetModel");
			this.getOwnerComponent().getModel('SUSetModel').setSizeLimit(filteredd.length);
			this.getView().setBusy(false);
		},

		onSave: function () {
			var that = this;
			var errorMaintainFlag = true;
			this.successFlag = true;
			var object = this.getOwnerComponent().getModel("detailModel").getData().items[0];
			// var user = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0];
			var LSize = this.getView().byId("labelSize").getSelectedKey();
			var reason = this.getView().byId("reasonId")._getSelectedItemText();
			var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "yyyy-MM-ddTHH:MM:SS"
			});
			var epcgdate = "",
				epcg = "";
			var tempDate = dtFormat.format(new Date());
			var entrydate = tempDate.split("T")[0] + "T00:00:00";
			var temptime = tempDate.split("T")[1];
			var entrytime = "PT" + temptime.split(":")[0] + "H" + temptime.split(":")[1] + "M" + temptime.split(":")[2] + "S";
			var oLoader = util.showLoader();
			oLoader.open();
			var oTempPostObj = {},
				oUrl = {};
			// oUrl.normal = "/PrintQRDataSet";
			oTempPostObj.normal = [];
			//var SUmodeldata = this.getOwnerComponent().getModel('SUSetModel').getData().items;
			var index = this.getView().byId("slctSU").getSelectedIndex();
			sap.ReprintSU = this.getOwnerComponent().getModel("SUSetModel").getData().items[index];
			for (var i = 0; i < 1; i++) {
				oTempPostObj.normal.push({
					"WhsNo": object.WhsNo,
					"suno": sap.ReprintSU.DestinationSU,
					"GRNo": object.MaterialDocument,
					"GRItem": object.MaterialDocumentItem,
					//"EntryDate": entrydate,
					//"EntryTime": entrytime,
					"printby": "",
					"barprint": true,
					"reprint": true,
					"repres": reason,
					"epcg": "",
					"EPCGDate": undefined,
					"LSize": LSize

					// "WhsNo": object.WhsNo,
					// "suno": SUmodeldata[i].DestinationSU,
					// "GRNo": object.MaterialDocument,
					// "GRItem": object.MaterialDocumentItem,
					// "EntryDate": entrydate,
					// "EntryTime": entrytime,
					// "printby": user.userID,
					// "barprint": true,
					// "reprint": true,
					// "repres": reason,
					// "epcg": epcg,
					// "epcgdate": epcgdate
				});
			}
			// util.postData.call(this, {
			// 	url: oUrl,
			// 	payload: oTempPostObj,
			// 	success: function (oResponse) {
			oLoader.close();
			// if (oResponse.__batchResponses) {
			// 	if (oResponse.__batchResponses[0].__changeResponses) {
			// 		var oResponseData = oResponse.__batchResponses[0].__changeResponses[0].data;

			if (this.successFlag) {
				this.showErrorDialog("success", "QR Label RePrinted", null, null, null, null);
				this.successFlag = false;
				// this.getOwnerComponent().getModel("oModelReprint").getData().Reprint.splice(that.index, 1);
				// this.getOwnerComponent().getModel("oModelReprint").refresh();
				// this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				// 	items: []
				// }), "listModelReprint");
				// this.getOwnerComponent().getModel("listModelReprint").refresh();
			
				//this.onClearPress();
			}
			// util.showErrorDialog("success", oResponse.ReturnMsg, null, function () {
			// 	this.onStepClear(true);
			// }.bind(this), null, null);
			// 	} 
			// }
			// }.bind(this),
			// 	error: function (oError) {
			// 		oLoader.close();
			// 		if (errorMaintainFlag) {
			// 			errorMaintainFlag = false;
			// 			var oErrMsg = null;
			// 			if (Number(oError.statusCode) === 400 || Number(oError.statusCode) === 500 || Number(oError.statusCode) ===
			// 				503) {
			// 				oErrMsg = oError.message;
			// 			}
			// 			if (oError.error && !oErrMsg) {
			// 				oErrMsg = oError.error.message.value;
			// 			}

			// 			util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
			// 			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// 				navigator.vibrate([200, 100, 200]);
			// 			}
			// 		}
			// 	}.bind(this)
			// }, "POST");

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
						that.getView().byId("btnSave").setVisible(false);
						//this.onClearPress();
						// that.getView().byId("barcode").setVisible(true);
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
			var listModelReprint = this.getOwnerComponent().getModel('listModelReprint');
			var filterModel = this.getView().getModel("filterModel");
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
						var aItem = listModelReprint.getData().items.map(function (obj, ind, arr) {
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
			// util.viewSettingDlg(this,"/GRItemsSet","/#GRItems/",["MaterialAndDesc","SupplierAndName"]);
			// var listModelReprint = this.getOwnerComponent().getModel('listModelReprint');
			// var filterModel = this.getOwnerComponent().getModel("filterModel");
			// filterModel.getData().filterItems = [];
			// filterModel.getData().sortItems = [];
			// filterModel.getData().dateItem = [{
			// 	datePicker: ""
			// }];
			// filterModel.refresh();
			// var oMetaModel = this.getOwnerComponent().getModel();
			// var itemObj = oMetaModel.oMetadata.mEntityTypes["/GRItemsSet"].property;
			// var keyArr = itemObj.map(function (obj) {
			// 	return obj.name;
			// });
			// for (var i = 1; i < keyArr.length; i++) {
			// 	var oText = oMetaModel.getProperty("/#GRItems/" + keyArr[i] + "/@sap:label");
			// 	if (oText) {
			// 		if (keyArr[i] === 'MaterialAndDesc' || keyArr[i] === 'SupplierAndName') {
			// 			filterModel.getData().sortItems.push({
			// 				name: oText,
			// 				value: keyArr[i],
			// 				selected: i === 1 ? true : false
			// 			});
			// 			// filterModel.getData().groupItems.push({
			// 			//     name: oText,
			// 			//     value: keyArr[i],
			// 			//     selected: false
			// 			// });
			// 			var aItem = listModelReprint.getData().items.map(function (obj, ind, arr) {
			// 				return obj[keyArr[i]];
			// 			});
			// 			var uniqItemArr = aItem.filter(function (value, index, sArr) {
			// 				return sArr.indexOf(value) === index;
			// 			});
			// 			var dumArr = [];
			// 			uniqItemArr.forEach(function (obj) {
			// 				var a = {
			// 					filKey: obj
			// 				};
			// 				dumArr.push(a);
			// 			});
			// 			filterModel.getData().filterItems.push({
			// 				name: oText,
			// 				key: keyArr[i],
			// 				value: dumArr,
			// 				datePicker: ""
			// 			});
			// 		}
			// 	}
			// }
			// filterModel.refresh();
		},
		handleCancel: function () {
			this.viewSettingDlg();
		},

		onQrCall: function () {
			this.grFlag = false;
			sap.printLabel = "RPrint";
			sap.LSize = this.getView().byId("labelSize").getSelectedKey();
			var index = this.getView().byId("slctSU").getSelectedIndex();
			sap.ReprintSU = this.getOwnerComponent().getModel("SUSetModel").getData().items[index];
			sap.ui.core.UIComponent.getRouterFor(this).navTo("QRCode", {});
		},
		onNavBack: function (oEvent) {

			this.onResetEntries();
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "TabText1") {
				
				sap.LSize = "";
				util.navBack();
				this.grFlag = true;
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "TabText2") {
				//	this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				// this.getView().byId("barcode").setVisible(true);
				//	this.onClearPress();
				this.getView().byId("sampleicontab").setSelectedKey("TabText1");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},

		//@@firesOnDateChange
		// handleFromChange: function (oEvent) {
		// 	if (oEvent.getSource().getValue()) {
		// 		this.searchDateObj["hasDate"] = true;
		// 		this.searchDateObj["selectedDate"] = oEvent.getSource().getValue();
		// 	} else {
		// 		this.searchDateObj["hasDate"] = false;
		// 		this.searchDateObj["selectedDate"] = oEvent.getSource().getValue();
		// 	}
		// },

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
			var oObj = oEvent.getSource().getBindingContext("listModelReprint").getObject();
			that.index = oEvent.getSource().getBindingContext("listModelReprint").getPath().split("/")[2];
			oObj["EPCG"] = false;
			this.getOwnerComponent().getModel("detailModel").setData({
				items: [oObj]
			});
			this.getOwnerComponent().getModel("detailModel").refresh();
			var icontab = this.getView().byId("sampleicontab");
			util.onNextIconTab(this, icontab);
			//this.getView().byId("btnclr").setVisible(true);
			// this.getView().byId("barcode").setVisible(false);
			this.getView().byId("btnSave").setVisible(true);
			this.getView().byId("labelSize").setSelectedKey("L");
			this.getSUTOSet(oObj.MaterialDocument, oObj.MaterialDocumentItem);
		},

		onResetEntries: function () {
			this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			this.getView().byId("labelSize").setSelectedKey("L");
			var resObj = this.getOwnerComponent().getModel("reasonModel").getData().items[0];
			if (resObj !== undefined) {
				this.getView().byId("reasonId").setSelectedKey(this.getOwnerComponent().getModel("reasonModel").getData().items[0].DestinationSU);
			}
		},

		onSelectIconTab: function (oEvent) {
			this.onResetEntries();
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				//	this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				// this.getView().byId("barcode").setVisible(false);
			} else {
				//	this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				// this.getView().byId("barcode").setVisible(true);
			}
		},

		onClearPress: function () {
			/*var icontab = this.getView().byId("sampleicontab");
			var oIconTabitems = icontab.getItems();
			for (var cnt = 1; cnt < oIconTabitems.length; cnt++) {
				oIconTabitems[cnt].setEnabled(false);
			}*/
			// this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
			// 	items: []
			// }), "listModelReprint");
			// this.getOwnerComponent().getModel("listModelReprint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "listModelReprint");
			this.getOwnerComponent().getModel("listModelReprint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				Reprint: []
			}), "oModelReprint");
			this.getOwnerComponent().getModel("oModelReprint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "detailModel");

			this.getOwnerComponent().getModel("detailModel").refresh();
			var first = 0;
			var formElements = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements();
			for (var i = 0; i < formElements.length; i++) {
				if (formElements[i].getFields()[0].getItems()[1].getCustomData().length !== 0) {
					if (first === 0) {
						formElements[i].getFields()[0].getItems()[1].setEnabled(true);
						formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(true);
						first = 1;
						util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Scan", null);
					} else {
						formElements[i].getFields()[0].getItems()[1].setEnabled(false);
						formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(false);
						util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Null", null);
					}
					formElements[i].getFields()[0].getItems()[1].setValue();
				}
			}

		},

		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				this._oDialogs["Dialog"] = sap.ui.xmlfragment("com.timad.internalwms.Fragment.DialogReprint", this);
   this.getView().addDependent(this._oDialogs["Dialog"]);
				// Fragment.load({
				// 	name: "com.timad.internalwms.Fragment.DialogReprint",
				// 	controller: this
				// }).then(function (oDialog) {
				// 	this._oDialogs["Dialog"] = oDialog;
				// 	this.getView().addDependent(this._oDialogs["Dialog"]);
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
		 * @memberOf com.drl.wms.DRLWMS.view.Reprint
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.drl.wms.DRLWMS.view.Reprint
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.drl.wms.DRLWMS.view.Reprint
		 */
		//	onExit: function() {
		//
		//	}

		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.timad.internalwms.view.RePrint
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.timad.internalwms.view.RePrint
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.timad.internalwms.view.RePrint
		 */
		//	onExit: function() {
		//
		//	}

	});

});