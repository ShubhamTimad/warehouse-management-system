sap.ui.define([
	"sap/ui/core/mvc/Controller",
	'sap/ui/core/Fragment',
	"com/timad/internalwms/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox",
	"sap/ui/core/format/DateFormat"
], function (Controller, Fragment, util, InstanceManager, MessageBox, DateFormat) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.issueAgainstOrder", {
		onInit: function () {
			this.oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.getOwnerComponent().getRouter().getRoute("issueAgainstOrder").attachPatternMatched(this.onRouteMatch, this);
			// 	var listModel = new sap.ui.model.json.JSONModel("./model/IssueOrder.json");
			// this.getOwnerComponent().setModel(listModel);
		},
		//@@patternMatch
		onRouteMatch: function (oEvent) {
			this.ResArr = [];
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				binLocation: ""
			}), "binLocationModel");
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
			this.suScan = false;
			this.getList();
			this.getView().byId("sampleicontab").setSelectedKey("order_List");
			var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
				0].getFields()[0].getItems()[0];
			searchFieldCntrl.setValue("");
			searchFieldCntrl.getDomRef().children[0].children[0].value = "";
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
			this.getView().byId("btnScan").setVisible(false);
		},
		onNavBack: function (oEvent) {
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "order_List") {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					if (window.plugins) {
						if (window.plugins.intentShim) {
							window.plugins.intentShim.unregisterBroadcastReceiver();
						}
					}
				}
				this.getOwnerComponent().getRouter(this).navTo("RouteMenu");
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "IssueOrderKey") {
				this.getView().byId("btnScan").setVisible(false);
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.getView().byId("binInfoBtn").setVisible(false);

				if (this.suScan) {
					this.suScan = false;
					var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						0].getItems()[0];
					srchField.setValue("").fireLiveChange();
				}
				this.onClearPress();
				var titleText = this.oResourceModel.getText("issueAgnstOrd_issueAgnstOrd");
				oEvent.getSource().getParent().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").setSelectedKey("order_List");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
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
					}
				}
			});
			// util.logout(this, "Login");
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
						new sap.ui.model.Filter("MaterialAndDesc", sap.ui.model.FilterOperator.Contains, searchObject)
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
		// handleConfirm: function (oEve) {
		// 	util.handleViewSettingDlgConfirmBtn(this, oEve);
		// },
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

		// //@@ to make view setting dialog from the data we have recived
		// viewSettingDlg: function () {
		// 	util.viewSettingDlg(this, "/ReservationItemsSet", "/#ReservationItems/", ["MaterialAndDesc", "Reservation", "OrderID"]);
		// },
		//@@handle cancel event of view setting dlg
		handleCancel: function () {
			this.viewSettingDlg();
		},
		//@@to make view settings dialog from data we have received
		viewSettingDlg: function () {
			var that = this;
			var listModel = that.getView().getModel('listModel');
			var filterModel = that.getView().getModel("filterModel");
			filterModel.getData().filterItems = [];
			filterModel.getData().sortItems = [];
			filterModel.getData().dateItem = [{
				datePicker: ""
			}];
			filterModel.refresh();
			var oMetaModel = that.getOwnerComponent().getModel("IssueOrderModel");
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
					if (keyArr[i] === 'MaterialAndDesc' || keyArr[i] === 'Reservation' || keyArr[i] === 'OrderID') {
						// if(keyArr[i] === 'Material' || keyArr[i] === 'Reservation' || keyArr[i] === 'MaterialName' || keyArr[i] === 'OrderID'){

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
		//@@to get list of GR
		getList: function (partialPostFlag) {
			var oModel = this.getOwnerComponent().getModel("IssueOrderModel");
			var listModel = this.getView().getModel('listModel');
			var todayDate = util.formatDateS(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = util.formatDateS(new Date(this.searchDateObj["selectedDate"]));
			}
			// var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			var oDialog = util.showLoader();
			// oDialog.open();
			// oDialog.close();

			var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "dd.MM.yyyy"
			});
			var todayDate = dtFormat1.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat1.format(new Date(this.searchDateObj["selectedDate"]));
			}

			var ReservationItemsSet = oModel.getData().ReservationItemsSet;
			var date = new Date();
			if (this.searchDateObj["selectedDate"] == "") {
				this.searchDateObj["selectedDate"] = dtFormat1.format(date);
			}
			if (partialPostFlag == false || partialPostFlag == true) {
				if (this.searchDateObj["selectedDate"].split("-").length == 1) {
					todayDate = this.searchDateObj.selectedDate;
				} else {
					todayDate = dtFormat1.format(new Date(this.searchDateObj.selectedDate));

				}

			}
			if (todayDate.split(".")[0] == date.getDate() - 1) {
				for (var i = 2; i < 3; i++) {

					if (oModel.getData().ReservationItemsSet[i].Flag == "true") {
						oModel.getData().ReservationItemsSet[i].ReqDate = todayDate;
					} else {
						oModel.getData().ReservationItemsSet[i].ReqDate = "";

					}
				}

				oModel.refresh();
			}

			if (todayDate.split(".")[0] == date.getDate()) {
				for (var i = 0; i < 2; i++) {

					if (oModel.getData().ReservationItemsSet[i].Flag == "true") {
						oModel.getData().ReservationItemsSet[i].ReqDate = todayDate;
					} else {
						oModel.getData().ReservationItemsSet[i].ReqDate = "";

					}
				}
				oModel.refresh();
			}
			var filteredd = ReservationItemsSet.filter(function (item) {
				return item.ReqDate === todayDate;
			});

			listModel.getData()["items"] = filteredd;
			listModel.refresh();
			listModel.setSizeLimit(filteredd.length);
			this.viewSettingDlg();
			// oModel.read("/ReservationItemsSet", {
			// 	filters: [new sap.ui.model.Filter("MoveType", "EQ", '261'),
			// 		new sap.ui.model.Filter("UserID", "EQ", userId),
			// 		new sap.ui.model.Filter("ReqDate", "EQ", todayDate)
			// 	],
			// 	success: function (oResponse) {
			// 		oDialog.close();
			// 		var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
			// 			pattern: "dd.MM.yyyy"
			// 		});
			// 		oResponse.results.forEach(function (obj) {
			// 			var formatedDate = dtFormat1.format(obj.ReqDate);
			// 			obj["ReqDate"] = formatedDate;
			// 			obj["Reservation"] = parseInt(obj["Reservation"], 10).toString();
			// 		});
			// 		listModel.getData()["items"] = oResponse.results;
			// 		listModel.refresh();
			// 		listModel.setSizeLimit(oResponse.results.length);
			// 		//	this.viewSettingDlg();
			// 		if (partialPostFlag) {
			// 			this.onClearPress();
			// 			this.handleSUValFunc();
			// 		} else {
			// 			this.viewSettingDlg();
			// 		}
			// 	}.bind(this),
			// 	error: function (err) {
			// 		oDialog.close();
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
			// var oControl=oEvent.getSource();
			// util.handleScanStatus(oControl, "Scan");
			// util.setBorderColor(oControl, "None");
		},
		//@@toSetValidBinData2Model
		bindBin: function (result) {
			result.toBin = "";
			var SUBin = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageBin;
			if (result.StoBin === SUBin) {
				this.getView().getModel("binModel").getData().items.push(result);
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
		//@@toValidateSU
		// validateSU: function (oControl) {
		// 	var that = this;
		// 	var suVal = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.SUNo;
		// 	var validatedSUArr = that.getView().getModel('listModel').getData().validatedSUArr;
		// 	if (validatedSUArr.length > 0) {
		// 		var flag = false;
		// 		validatedSUArr.forEach(function (obj) {
		// 			if (obj.DestinationSU === suVal) {
		// 				flag = true;
		// 			}
		// 		});
		// 		if (flag) {
		// 			var vMsg = "Label is scanned already";
		// 			util.showErrorDialog("information", vMsg);
		// 			oControl.setValue("");
		// 			oControl.getDomRef().children[0].children[0].value = "";
		// 			util.handleScanStatus(oControl, "Scan");
		// 			that.handleFocus(that, oControl);
		// 		} else {
		// 			that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
		// 		}
		// 	} else {
		// 		that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
		// 	}
		// },
		// /	handleValidationForSU: function (that, oControl, suVal, validatedSUArr) {
		// 		var SUTOSetModel = that.getView().getModel("SUTOSetModel");
		// 		var SUToArr = SUTOSetModel.getData().SUTOSetModel;
		// 		validatedSUArr.push(SUToArr);
		// 		// validatedSUArr.push(SUToArr[0]);
		// 		var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
		// 		that.labelCountTxtArr = labelCountTxt.split("/");
		// 		var diffVal = "",
		// 			labelCnt = "",
		// 			oNextControl = "";
		// 		diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
		// 		if (Number(SUToArr.AvailableStock) >= diffVal) {
		// 			that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
		// 			labelCnt = that.labelCountTxtArr.join('/');
		// 			that.getView().getModel('listModel').getData().qtyCount = labelCnt;
		// 			that.getView().getModel('listModel').refresh();
		// 		} else if (Number(SUToArr.AvailableStock) < diffVal) {
		// 			that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + Number(SUToArr.AvailableStock);
		// 			labelCnt = that.labelCountTxtArr.join('/');
		// 			that.getView().getModel('listModel').getData().qtyCount = labelCnt;
		// 			that.getView().getModel('listModel').refresh();
		// 		}
		// 		oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
		// 			oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
		// 		util.handleScanStatus(oControl, "Success", oNextControl);
		// 		that.handleFocus(that, oNextControl);
		// 	},
		onValidateSUBtn: function (oEvent) {
			//var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var sectionTab = formEle[j].getFormElements();
			sectionTab[5].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue().trim()
			});
		},
		onValidateBinBtn: function (oEvent) {
			//var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var sectionTab = formEle[j].getFormElements();
			sectionTab[6].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue().trim()
			});
		},
		//@@toValidateData
		onValidateData: function (oEvent) {
			if (oEvent.getParameters().query.trim()) {
				var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				if (oControl.getCustomData()[2]) {
					// oDialog.open();
					var url, filters = [];
					if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
						var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
						var atemp = stemp.split(",");
						for (var i = 0; i < atemp.length; i++) {
							if (i === 0) {
								filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue().trim()));
							} else {
								switch (atemp[i]) {
								case "Material":
									filters.push(
										new sap.ui.model.Filter(
											atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Material
										));
									break;
								case "Plant":
									filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Plant));
									break;
								case "AvailableStock":
									filters.push(new sap.ui.model.Filter(atemp[i], "GT", 0));
									break;
								case "StorageType":
									filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0][
										"StorageType"
									]));
									break;
								}
							}
						}
					}
					// 					url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
					// 					util.readData.call(this, {
					// 						url: url,
					// 						filters: filters,
					// 						success: function (oResponse) {
					// oDialog.close();
					var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.SUNo == oControl.getValue() &&
						o.Flag == "true");

					if (oResponse.length > 0) {
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							var status = this.bindBin(oResponse.results);
							if (status === "fail") {
								util.handleScanStatus(oControl, "Error", null);
								if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
									navigator.vibrate([200, 100, 200]);
								}
								var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
								var sText = oControl.getCustomData()[2].getValue().split("/")[2] + "does not exist.";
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
								this.getView().byId("btnSave").setEnabled(true);
							}
						}
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
							this.getView().byId("btnSave").setEnabled(false);
							this.SUObj = oResponse;
							this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = oResponse;
							this.getView().getModel('SUTOSetModel').refresh();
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
														liveChange: function (oEvent) {
															var val = +oEvent.getSource().getValue();
															if (val > +this.SUObj[0].AvailableStock || val <= 0 || isNaN(val) || val > diffVal) {
																if (val === 0) {
																	oEvent.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
																		false);
																} else {
																	oEvent.getSource().setValueState(sap.ui.core.ValueState.Error);
																	oEvent.getSource().setValue("");
																	oEvent.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
																		false);
																}
															} else {
																oEvent.getSource().setValueState(sap.ui.core.ValueState.None);
																oEvent.getSource().getParent().getParent().getParent().getParent().getContent()[0].getBeginButton().setEnabled(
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
									press: function (oEvent) {
										this.userInput = oEvent.getSource().getParent().getContent()[0].getItems()[2].getItems()[1].getValue();
										oControl.setValue(this.userInput);
										this.userInput = oEvent.getSource().getParent().getContent()[0].getItems()[2].getItems()[1].getValue();
										oControl.setValue(this.userInput);
										// var model=this.getView().getModel('listModel').getData().items;
										// for(var i in model){
										// 	for(var j in model[i].items)
										// 	if(this.getView().getModel('listModel').getData().selectedListItem.Reservation==model[i].Reservation){
										// 	if(suVal==model[i].items[j].SUNo){
										// 		model[i].items[j].AvailableStock=Number(model[i].items[j].AvailableStock)-Number(this.userInput);

										// 			this.getView().getModel('listModel').refresh();

										// 	}
										// 	}
										// }
										var obj = {
											suNo: suVal,
											qnty: this.userInput
										};
										this.ResArr.push(obj);
										var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
											oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[
											1];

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
							oDialog1.open();
						}
					} else {
						oDialog.close();
						var sText;
						util.handleScanStatus(oControl, "Error", null);
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							navigator.vibrate([200, 100, 200]);
						}
						var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							sText = this.oResourceModel.getText("suBinScan_binErrMsg");
						} else if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
							sText = this.oResourceModel.getText("suBinScan_suErrMsg");
						}
						util.showErrorDialog("error", sText, null, null, null, title);
						util.setBorderColor(oControl, "Error");
					}
					// 						}.bind(this),
					// 						error: function (err) {
					// 							oDialog.close();
					// 							var errMsg = null;
					// 							if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
					// 								504) {
					// 								errMsg = err.message;
					// 							}
					// 							if (err.responseText) {
					// 								errMsg = JSON.parse(err.responseText).error.message.value;
					// 							}
					// 							util.showErrorDialog("error", errMsg, null, null, null, "Error");
					// 							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					// 								navigator.vibrate([200, 100, 200]);
					// 							}
					// 						}
					// 					});
				} else {
					if (oControl.getCustomData()[1].getValue() === "Save") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSave").setEnabled(true);
					} else {
						var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
						var j;
						formEle.forEach(function (obj, index) {
							if (obj.getId().search("container") !== -1) {
								j = index;
							}
						});
						var oNextControl = formEle[j].getFormElements()[oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
					}
				}
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}
		},

		onValidateBinData: function (oEvent) {
			if (oEvent.getParameters().query) {
				//var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				var SUBin = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0]["StorageBin"];
				// 				var SUBin = this.getView().getModel("SUTOSetModel").getData().SUTOSetModel.StorageBin;
				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
				if (SUBin == oControl.getValue().trim().toUpperCase()) {

					var SUTOSetModel = this.getView().getModel("SUTOSetModel");
					var SUToArr = SUTOSetModel.getData().SUTOSetModel;
					var labelCountTxt = this.getView().getModel('listModel').getData().qtyCount;
					this.labelCountTxtArr = labelCountTxt.split("/");
					var diffVal = "",
						labelCnt = "",
						oNextControl = "",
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
					var sText = " SU# " + SUToArr[0].SUNo + "\n Quantity: " + SUToArr[0].usedStock + "\n Storage Bin: " + SUToArr[0].StorageBin;

					util.showErrorDialog("information", sText, null, function () {
						if (parseInt(this.labelCountTxtArr[0], 10) !== parseInt(this.labelCountTxtArr[1], 10)) {
							util.handleScanStatus(oControl, "Null");
						}

					}.bind(this), null, title);
					if (oControl.getCustomData()[1].getValue() === "Save/Bin") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSave").setEnabled(true);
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
		//@@handleSelectListItem
		onListPress: function (oEvent) {
			var icontab = this.getView().byId("sampleicontab");
			this.index = oEvent.getSource().getBindingContextPath().split("/")[2];
			this.oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			this.itemText = JSON.parse(JSON.stringify(this.oListItem));
			this.getView().getModel('listModel').getData()['selectedListItem'] = this.itemText;
			this.getView().getModel('listModel').getData()['qtyCount'] = "0/" + Number(this.oListItem.OpenQuantity);
			this.itemText = JSON.parse(JSON.stringify(this.oListItem));
			this.getView().getModel('listModel').refresh();
			this.getView().byId("btnScan").setVisible(true);
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			this.getView().byId("binInfoBtn").setVisible(true);

			this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			// var titleText = this.oResourceModel.getText("issueAgnstOrd_IssueTab");
			// icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			util.onNextIconTab(this, icontab);
		},
		handleSUValFunc: function () {
			var listModel = this.getView().getModel('listModel');
			var selItem = listModel.getData()['selectedListItem'],
				selReserveNum = selItem["Reservation"];
			var listItemArr = listModel.getData()["items"];
			listItemArr.forEach(function (obj) {
				if (selReserveNum === obj["Reservation"] && selItem["ReservationItem"] === obj["ReservationItem"]) {
					listModel.getData()['qtyCount'] = "0/" + Number(obj["OpenQuantity"]);
					listModel.getData()['selectedListItem'] = obj;
				}
			});
			listModel.refresh();

		},
		//@@handleIconTabSelection
		onSelectIconTab: function (oEvent) {
			var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnScan").setVisible(true);
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				this.getView().byId("binInfoBtn").setVisible(true);
				titleText = this.oResourceModel.getText("issueAgnstOrd_IssueTab");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				if (this.suScan) {
					this.suScan = false;
					var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						0].getItems()[0];
					srchField.setValue("").fireLiveChange();
				}
				this.getView().byId("btnScan").setVisible(false);
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.getView().byId("binInfoBtn").setVisible(false);
				this.onClearPress();
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
				titleText = this.oResourceModel.getText("issueAgnstOrd_issueAgnstOrd");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			}
		},
		//@@toClearAllValues
		onClearPress: function () {
			this.ResArr = [];
			var listModel = this.getView().getModel('listModel');
			if (Object.keys(listModel.getData()['selectedListItem']).length > 0) {
				var totalQty = listModel.getData()['selectedListItem']['OpenQuantity'];
				listModel.getData()['qtyCount'] = "0/" + Number(totalQty);
				this.itemText = JSON.parse(JSON.stringify(this.oListItem));
				listModel.getData()['selectedListItem'] = this.itemText;
			}

			listModel.getData().validatedSUArr = [];
			this.getView().getModel("listModel").refresh();
			this.getView().getModel('binModel').getData().items = [];
			this.getView().getModel('binModel').refresh();
			this.getView().getModel('SUTOSetModel').getData().SUTOSetModel = [];
			this.getView().getModel('SUTOSetModel').refresh();

			this.getView().byId("btnSave").setEnabled(false);
			var first = 0;
			//var formElements = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var formElements = formEle[j].getFormElements();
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
			var that = this;
			var partialPostFlag = false;
			var errorMaintainFlag = true;
			var sampleicontabId = this.byId("sampleicontab");
			var btnClrId = this.getView().byId("btnclr");
			var btnSaveId = this.getView().byId("btnSave");
			var saveFunc = function () {
				var listModel = that.getView().getModel('listModel');
				var validatedSUArr = listModel.getData().validatedSUArr;
				var selectedListItem = listModel.getData().selectedListItem;
				var qty = listModel.getData()['qtyCount'].split("/")[0];
				var reqDate = selectedListItem["ReqDate"].split(".");
				var reqDateFormated = reqDate[2] + "-" + reqDate[1] + "-" + reqDate[0];
				var itemText = that.getView().byId("itemText").getValue();
				var items = [];
				if (partialPostFlag == true) {
					var model = listModel.getData().items;

					var oModel = that.getOwnerComponent().getModel("IssueOrderModel").getData();
					var Ind;

					for (var k in oModel.ReservationItemsSet) {
						if (oModel.ReservationItemsSet[k].Reservation == model[that.index].Reservation) {
							Ind = k;
						}

					}

					for (var i in oModel.ReservationItemsSet[Ind].items) {
						if (that.getView().getModel('listModel').getData().selectedListItem.Reservation == oModel.ReservationItemsSet[Ind].Reservation) {
							for (var j in that.ResArr) {
								if (that.ResArr[j].suNo == oModel.ReservationItemsSet[Ind].items[i].SUNo) {
									oModel.ReservationItemsSet[Ind].items[i].AvailableStock = Number(oModel.ReservationItemsSet[Ind].items[i].AvailableStock) -
										Number(that.ResArr[j].qnty);
									var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
										'listModel').getData().qtyCount.split("/")[0])
									oModel.ReservationItemsSet[Ind].OpenQuantity = RemQnty;
									that.getView().getModel('listModel').getData().selectedListItem.OpenQuantity = RemQnty;
									// oModel.ReservationItemsSet[Ind].ItemText = itemText;
									if (oModel.ReservationItemsSet[Ind].items[i].AvailableStock == 0) {
										// 										oModel.ReservationItemsSet[Ind].items.splice(i, 1);
										oModel.ReservationItemsSet[Ind].items[i].Flag = false;
									}
									that.getOwnerComponent().getModel('IssueOrderModel').refresh();
									that.getView().getModel("listModel").refresh();

								}
							}

						}
					}
					that.getView().getModel('listModel').getData().qtyCount.split("/")
					that.onClearPress();
					sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
					sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
					//var vmsg = "";
					//vmsg=""+sap.ui.getCore().TO + " TO has been created " + "\n " + sap.ui.getCore().MatDoc + " MatDoc has been created";
					var vmsg = sap.ui.getCore().TO + " " + "TO has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
						"MatDoc has been created ";
					util.showErrorDialog("success", vmsg, null, function () {
						// 					sampleicontabId.getItems()[1].setEnabled(false);
						// 					sampleicontabId.setSelectedKey("order_List");
						// 					sampleicontabId.fireSelect();
						// 					that.byId("totalCnt").setText("Total " + listModel.getData().items.length + " items");
						// 					that.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						// 						0].getItems()[0].setValue("");
						// 					that.onListLiveSearch();
					});
					// 					that.getList();
					//break;
				}
				if (partialPostFlag == false) {
					var Index;

					var oModel = that.getOwnerComponent().getModel("IssueOrderModel").getData();
					for (var i in oModel.ReservationItemsSet) {
						if (listModel.getData().selectedListItem.Reservation == oModel.ReservationItemsSet[i].Reservation) {
							Index = i;
							oModel.ReservationItemsSet[i].Flag = false;
							that.getOwnerComponent().getModel("IssueOrderModel").refresh();

						}
					}
					for (var i in oModel.ReservationItemsSet[Index].items) {
						for (var j in that.ResArr) {
							if (that.ResArr[j].suNo == oModel.ReservationItemsSet[Index].items[i].SUNo) {
								oModel.ReservationItemsSet[Index].items[i].AvailableStock = Number(oModel.ReservationItemsSet[Index].items[i].AvailableStock) -
									Number(that.ResArr[j].qnty);
								var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
									'listModel').getData().qtyCount.split("/")[0])
								oModel.ReservationItemsSet[Index].OpenQuantity = RemQnty;
								// /	oModel.ReservationItemsSet[Index].ItemText = itemText;
								if (oModel.ReservationItemsSet[Index].items[i].AvailableStock == 0) {
									oModel.ReservationItemsSet[Index].items[i].Flag = false;
									// model[that.index].items.splice(i, 1);
								}
								// that.getView().getModel('IssueOrderModel').refresh();

							}
						}
					}
					that.getOwnerComponent().getModel("IssueOrderModel").refresh();
					that.getView().getModel("listModel").refresh();
					that.getList(false);
					btnClrId.setVisible(false);
					btnSaveId.setVisible(false);
					that.onClearPress();
					sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
					sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
					// var vmsg = "";
					// vmsg=""+sap.ui.getCore().TO + " TO has been created " + "\n " + sap.ui.getCore().MatDoc=Number + " MatDoc has been created";
					var vmsg = sap.ui.getCore().TO + " " + "TO has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
						"MatDoc has been created ";
					util.showErrorDialog("success", vmsg, null, function () {
						sampleicontabId.getItems()[1].setEnabled(false);
						sampleicontabId.setSelectedKey("order_List");
						sampleicontabId.fireSelect();
						that.byId("totalCnt").setText("Total " + listModel.getData().items.length + " items");
						that.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
							0].getItems()[0].setValue("");
						that.onListLiveSearch();
					});

					// 							btnClrId.setVisible(false);
					// 				btnSaveId.setVisible(false);
					// 				that.onClearPress();

				}

				// 	for(var i in that.getView().getModel("listModel").getData().selectedListItem.items){
				// 		for(var j in validatedSUArr){
				// 			if(validatedSUArr[j].SUNo!==  that.getView().getModel("listModel").getData().selectedListItem.items[i].SUNo){
				// 				items.push( that.getView().getModel("listModel").getData().selectedListItem.items[i]);
				// 			}
				// 		}
				// 	}
				// 	for(i in validatedSUArr){
				// 		items.push(validatedSUArr[i]);
				// 	}

				var ReservItmqnty = 0;
				for (var i = 0; i < validatedSUArr.length; i++) {
					ReservItmqnty = ReservItmqnty + Number(validatedSUArr[i].usedStock);

				}

				var Tobj = {
					"BaseUnit": selectedListItem.BaseUnit,
					"Batch": selectedListItem.Batch,
					"Bin": "",
					"Flag": "true",
					"CostCenDes": "",
					"CostCenter": "",
					"Customer": "",
					"DelInd": false,
					"FisInd": false,
					"GRNo": "",
					"ItemText":"",
					// "ItemText": selectedListItem.ItemText,
					"Material": selectedListItem.Material,
					"MaterialAndDesc": selectedListItem.MaterialAndDesc,
					"MaterialName": selectedListItem.MaterialName,
					"MoveType": "261",
					"OpenQuantity": qty,
					"OrderID": selectedListItem.OrderID,
					"Plant": selectedListItem.Plant,
					"RecordType": "",
					"ReqDate": selectedListItem.ReqDate,
					"Reservation": selectedListItem.Reservation,
					"ReservationItem": selectedListItem.ReservationItem,
					"ResvnItmRequiredQtyInBaseUnit": ReservItmqnty,
					"ResvnItmWithdrawnQtyInBaseUnit": ReservItmqnty,
					"ReturnMsg": "",
					"SalesOrder": "",
					"ScanSUNo": "",
					"SpecStockInd": "",
					"StorageBin": "",
					"StorageLocation": selectedListItem.StorageLocation,
					"ToNum": selectedListItem.ToNum,
					"UserID": "P90008886",
					"Vendor": "",
					"WhsNo": "",
					"items": oModel.ReservationItemsSet[Index] == undefined ? oModel.ReservationItemsSet[Ind].items : oModel.ReservationItemsSet[
						Index].items,
					"bins": oModel.ReservationItemsSet[Index] == undefined ? oModel.ReservationItemsSet[Ind].bins : oModel.ReservationItemsSet[
						Index].bins	
				};
                    var ReservationFlag=false;
				if (that.getOwnerComponent().getModel("ReturnOrderModel") == undefined) {
					that.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel([Tobj]), "ReturnOrderModel");
				} else {
					var ind;
					var model = that.getOwnerComponent().getModel("ReturnOrderModel").getData().data;
					if (model.length == 0) {
						model.push(Tobj);
						that.getOwnerComponent().getModel("ReturnOrderModel").refresh();

					} else {
						for (var i in model) {
							if (model[i].Reservation == Tobj.Reservation) {
								ind = i;
								model[i].Flag == false ? model[i].Flag = "true" : model[i].Flag;
								model[i].ItemText = Tobj.ItemText;
								model[i].ResvnItmRequiredQtyInBaseUnit = Number(model[i].ResvnItmRequiredQtyInBaseUnit) + Number(Tobj.ResvnItmRequiredQtyInBaseUnit);
								model[i].ResvnItmWithdrawnQtyInBaseUnit = Number(model[i].ResvnItmWithdrawnQtyInBaseUnit) + Number(Tobj.ResvnItmWithdrawnQtyInBaseUnit);
                                ReservationFlag=true;               
							} 
						}
                            if(ReservationFlag==false)
							 {
								model.push(Tobj);
								var field = model.filter(o => o.Reservation == Tobj.Reservation);
								ind = model.indexOf(field[0]);
							
							}

						
						for (var j in model[ind].items) {
							for (var k in Tobj.items)
								if (model[ind].items[j].SUNo == Tobj.items[k].SUNo) {
									model[ind].items[j].usedStock = Number(model[ind].items[j].usedStock) + Number(Tobj.items[k].usedStock)
								}
						}
						that.getOwnerComponent().getModel("ReturnOrderModel").refresh();
					}
				}

				// 				btnClrId.setVisible(false);
				// 				btnSaveId.setVisible(false);
				// 				that.onClearPress();
				// 				sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
				// 				var vmsg = "Issue order " + sap.ui.getCore().TO + " confirmed successfully.";
				// 				util.showErrorDialog("success", vmsg, null, function () {
				// 					sampleicontabId.getItems()[1].setEnabled(false);
				// 					sampleicontabId.setSelectedKey("order_List");
				// 					sampleicontabId.fireSelect();
				// 					that.byId("totalCnt").setText("Total " + listModel.getData().items.length + " items");
				// 					that.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
				// 						0].getItems()[0].setValue("");
				// 					that.onListLiveSearch();
				// 				});

			};
			var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
			var labelCountTxtArr = labelCountTxt.split("/");
			if (Number(labelCountTxtArr[0]) === Number(labelCountTxtArr[1])) {
				partialPostFlag = false;
				saveFunc();
			} else {
				var vMsg = this.oResourceModel.getText("issueAgnstOrd_isueQtyLessMsg");
				util.showErrorDialog("alert", vMsg, null, function (uthat, oAction) {
					if (oAction === "Ok") {
						partialPostFlag = true;
						saveFunc();
					} else {
						//var oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
						//	5].getFields()[0].getItems()[1];
						var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
						var j;
						formEle.forEach(function (obj, index) {
							if (obj.getId().search("container") !== -1) {
								j = index;
							}
						});
						var oNextControl = formEle[j].getFormElements()[5].getFields()[0].getItems()[1];
						oNextControl.setValue('');
						oNextControl.setEnabled(true);
						util.handleScanStatus(oNextControl, "Scan");
						this.handleFocus(this, oNextControl);
					}
				}.bind(that), ["Ok", "Cancel"], "Alert");
			}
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
					name: "com.timad.internalwms.Fragment.IssueOrder",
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
		handleBinInfo: function () {
			var oModel = this.getOwnerComponent().getModel();
			var materialNo = this.getView().getModel('listModel').getData()['selectedListItem'].Material;
			var oDialog = util.showLoader();
			var oResponse = this.getView().getModel('listModel').getData()['selectedListItem']['bins']
			this.getView().getModel("binLocationModel").getData().binLocation = oResponse;
			this.getView().getModel("binLocationModel").refresh();
			var oDialog1 = new sap.m.Dialog({
				title: "Available in Bin",
				titleAlignment: "Center",
				type: "Message",
				content: [
					new sap.m.List({
						items: {
							path: 'binLocationModel>/binLocation',
							template: new sap.m.StandardListItem({
								title: "{binLocationModel>bin}"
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
			// 		oDialog.close();
			// 		oResponse.results.sort(function (b, x) {
			// 			return Number(b.StorageBin.split("-")[0]) - Number(x.StorageBin.split("-")[0])
			// 		});
			// 		this.getView().getModel("binLocationModel").getData().binLocation = oResponse.results;
			// 		this.getView().getModel("binLocationModel").refresh();
			// 		var oDialog1 = new sap.m.Dialog({
			// 			title: "Available in Bin",
			// 			titleAlignment: "Center",
			// 			type: "Message",
			// 			content: [
			// 				new sap.m.List({
			// 					items: {
			// 						path: 'binLocationModel>/binLocation',
			// 						template: new sap.m.StandardListItem({
			// 							title: "{binLocationModel>StorageBin}"
			// 						})
			// 					}
			// 				})
			// 			],
			// 			beginButton: new sap.m.Button({
			// 				text: "Close",
			// 				press: function (oEvent) {
			// 					oDialog1.close();
			// 					oDialog1.destroy(true);
			// 				}.bind(this)
			// 			})
			// 		}).addStyleClass("sapUiNoContentPadding");
			// 		this.getView().addDependent(oDialog1);
			// 		oDialog1.open();
			// 	}.bind(this),
			// 	error: function (err) {
			// 		oDialog.close();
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
				util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
			}
		},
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
		//@@handleScanedVal
		handleScannedBarcode: function (scannedValue) {
			//if any dialog open then close it.
			InstanceManager.getOpenDialogs().forEach(function (f) {
				f.close();
			});
			if (this.getView().byId("sampleicontab").getSelectedKey() === 'order_List') {
				var listData = this.getView().getModel("listModel").getData()["items"];
				if (listData.length > 0) {
					this.suScan = true;
					var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						0].getItems()[0];
					srchField.setValue(parseInt(scannedValue, 10)).fireLiveChange();
					this.getView().byId("sampleicontab").getItems()[0].getContent()[1].getItems()[0].firePress();
				}
			} else {
				//var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements();
				var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
				var j;
				formEle.forEach(function (obj, index) {
					if (obj.getId().search("container") !== -1) {
						j = index;
					}
				});
				var sectionTab = formEle[j].getFormElements();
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