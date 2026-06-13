/*global datawedge:true*/
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	'sap/ui/core/Fragment',
	"com/timad/internalwms/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox"
], function (Controller, Fragment, util, InstanceManager, MessageBox) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.returnAgainstOrder_List", {

		onInit: function () {
			this.oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.getOwnerComponent().getRouter().getRoute("returnAgainstOrder_List").attachPatternMatched(this.onRouteMatch, this);
			//document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);
		},
		onNavBack: function (oEvent) {
			var that = this;
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "order_List") {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					if (window.plugins) {
						if (window.plugins.intentShim) {
							window.plugins.intentShim.unregisterBroadcastReceiver();
						}
					}
				}
				that.getOwnerComponent().getRouter(that).navTo("RouteMenu");
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "IssueOrderKey") {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnScan").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.getView().byId("binInfoBtn").setVisible(false);
				this.onClearPress();
				this.getView().byId("sampleicontab").setSelectedKey("order_List");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},
		//@@patternMatch
		onRouteMatch: function (oEvent) {
			this.ResArr = [];
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				binLocation: ""
			}), "binLocationModel");
			this.SUFlag = false;
			this.BINFlag = false;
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
		//@@handle cancel event of view setting dlg
		handleCancel: function () {
			this.viewSettingDlg();
		},
		//@@to get list of GR
		getList: function (filFunc) {
			var oModel = this.getOwnerComponent().getModel("ReturnOrderModel");
			var listModel = this.getView().getModel('listModel');

			var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "dd.MM.yyyy"
			});
			var todayDate = dtFormat1.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat1.format(new Date(this.searchDateObj["selectedDate"]));
			}
			// var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			var ReservationItemsSet = oModel.getData().data;

			var filteredd = ReservationItemsSet.filter(function (item) {
				return item.ReqDate === todayDate && item.Flag == "true";
			});

			listModel.getData()["items"] = filteredd;
			listModel.refresh();
			listModel.setSizeLimit(filteredd.length);
			this.viewSettingDlg();
		},
		//@@inputLiveChange
		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},
		//@@toSetValidBinData2Model
		bindBin: function (result) {
			result[0].toBin = "";
			var SUBin = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0]["StorageBin"];
			if (result[0].StoBin === SUBin) {
				this.getView().getModel("binModel").getData()["items"].push(result[0]);
				this.getView().getModel("binModel").refresh();
				var validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
				validatedSUArr[validatedSUArr.length - 1]["ScanBin"] = result[0].StoBin;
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
			this.SUFlag = true;
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var sectionTab = formEle[j].getFormElements();
			sectionTab[5].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});

		},
		onValidateBinBtn: function (oEvent) {
			this.BINFlag = true;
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
									filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0]
										.plant));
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
					// url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
					// util.readData.call(this, {
					// 	url: url,
					// 	filters: filters,
					// 	success: function (oResponse) {
					// oDialog.close();
					var ScanSU;
					if (oControl.getId().split("--")[1] == "SU") {
						var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.SUNo == oControl.getValue());
						oResponse.length > 0 ? ScanSU = oResponse[0].SUNo : "";
					} else {
						var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.StorageBin == oControl.getValue() &&
							o.SUNo == this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0].SUNo);
					}
					if (oResponse.length > 0) {
						var diffVal = "",
							labelCnt = "",
							oNextControl = "",
							validatedSUArr = "";
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							this.BINFlag = false;
							oControl.setEnabled(false);
							oButton.setEnabled(false);
							util.setBorderColor(oControl, "None");
							util.setBorderColor(oControl, "Success");
							validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
							var SUTOSetModel = this.getView().getModel("SUTOSetModel");
							var SUToArr = SUTOSetModel.getData().SUTOSetModel;
							var labelCountTxt = this.getView().getModel('listModel').getData().qtyCount;
							this.labelCountTxtArr = labelCountTxt.split("/");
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
								oNextControl = oControl.getParent().getParent().getParent().getFormElements()[5].getFields()[0].getItems()[1];
								oNextControl.setValue("");
								oControl.setValue("");
								oNextControl.setEnabled(true);
								util.handleScanStatus(oNextControl, "Scan");
								this.handleFocus(this, oNextControl);
							}
							SUTOSetModel.refresh();
							validatedSUArr.push(SUToArr[0]);
							validatedSUArr[validatedSUArr.length - 1]["ScanBin"] = oResponse[0].StoBin;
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
						}
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "SU") {
							this.SUFlag = false;
							this.getView().byId("btnSave").setEnabled(false);
							this.SUObj = oResponse;
							this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = oResponse;
							this.getView().getModel('SUTOSetModel').refresh();
							var suVal = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0].SUNo;
							validatedSUArr = this.getView().getModel('listModel').getData().validatedSUArr;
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
							var returnCountTxt = this.getView().getModel('listModel').getData().qtyCount;
							var returnCountTxtArr = returnCountTxt.split("/");
							diffVal = Number(returnCountTxtArr[1]) - Number(returnCountTxtArr[0]);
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
										oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
											oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[
											1];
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
							oDialog1.open();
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
					// 	}.bind(this),
					// 	error: function (err) {
					// 		//this.getView().byId("btnSave").setEnabled(false);
					// 		var errMsg = null;
					// 		if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
					// 			504) {
					// 			errMsg = err.message;
					// 		}
					// 		if (err.responseText) {
					// 			errMsg = JSON.parse(err.responseText).error.message.value;
					// 		}
					// 		util.showErrorDialog("error", errMsg,null, null, null, "Error");
					// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					// 			navigator.vibrate([200, 100, 200]);
					// 		}
					// 	}
					// });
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
			var suVal = this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'][0].SUNo;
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
			validatedSUArr.push(SUToArr[0]);
			var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
			that.labelCountTxtArr = labelCountTxt.split("/");
			var diffVal = "",
				labelCnt = "",
				oNextControl = "";
			diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
			if (Number(SUToArr[0].AvailableStock) >= diffVal) {
				that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
				labelCnt = that.labelCountTxtArr.join('/');
				that.getView().getModel('listModel').getData().qtyCount = labelCnt;
				that.getView().getModel('listModel').refresh();
			} else if (Number(SUToArr[0].AvailableStock) < diffVal) {
				that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + Number(SUToArr[0].AvailableStock);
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

			this.index = oEvent.getSource().getBindingContextPath().split("/")[2];
			var icontab = this.getView().byId("sampleicontab");
			this.oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			this.itemText = JSON.parse(JSON.stringify(this.oListItem));
			this.getView().getModel('listModel').getData()['selectedListItem'] = this.itemText;
			this.getView().getModel('listModel').getData()['qtyCount'] = "0/" + Number(this.oListItem.ResvnItmWithdrawnQtyInBaseUnit);
			this.getView().getModel('listModel').refresh();
			this.getView().byId("btnScan").setVisible(true);
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			this.getView().byId("binInfoBtn").setVisible(true);
			this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			//	var titleText = this.oResourceModel.getText("returnAgnstOrd_returnTab");
			//	icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			// 			util.handleScrollPage(this, "returnOrderPage", 1);
			util.onNextIconTab(this, icontab);
		},
		//@@handleIconTabSelection
		onSelectIconTab: function (oEvent) {
			//var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				this.getView().byId("binInfoBtn").setVisible(true);

				// titleText = this.oResourceModel.getText("issueAgnstOrd_issueAgnstOrd");
				// oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScan").setVisible(false);

				this.onClearPress();
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
				// titleText = this.oResourceModel.getText("issueAgnstOrd_orderList");
				// oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			}
		},
		//@@toClearAllValues
		onClearPress: function () {
			this.ResArr = [];
			var listModel = this.getView().getModel('listModel');
			//listModel.getData().ItemText="";
			if (Object.keys(listModel.getData()['selectedListItem']).length > 0) {
				var totalQty = listModel.getData()['selectedListItem']['ResvnItmWithdrawnQtyInBaseUnit'];
				listModel.getData()['qtyCount'] = "0/" + Number(totalQty);
				this.itemText = (this.oListItem);
				listModel.getData()['selectedListItem'] = this.itemText;
			}
			listModel.getData().validatedSUArr = [];
			listModel.refresh();
			this.getView().getModel('binModel').getData()['items'] = [];
			this.getView().getModel('binModel').refresh();
			this.getView().getModel('SUTOSetModel').getData()['SUTOSetModel'] = "";
			this.getView().getModel('SUTOSetModel').refresh();
			this.getView().byId("btnSave").setEnabled(false);
			var first = 0;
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
			var sampleicontabId = this.byId("sampleicontab");
			var btnClrId = this.getView().byId("btnclr");
			var btnSaveId = this.getView().byId("btnSave");
			var errorMaintainFlag = true;
			var saveFunc = function () {
				var listModel = that.getView().getModel('listModel');
				var validatedSUArr = listModel.getData().validatedSUArr;
				var selectedListItem = listModel.getData().selectedListItem;
				var itemText = listModel.getData()['selectedListItem'].ItemText;
				var qty = listModel.getData()['qtyCount'].split("/")[0];
				var reqDate = selectedListItem["ReqDate"].split(".");
				var reqDateFormated = reqDate[2] + "-" + reqDate[1] + "-" + reqDate[0];
				var oTempPostObj = {},
					oUrl = {};
				oUrl.normal = [];
				oTempPostObj.normal = [];
				if (!partialPostFlag) {

					var Index;

					var oModel = that.getOwnerComponent().getModel("ReturnOrderModel").getData().data;
					for (var i in oModel) {
						if (listModel.getData().selectedListItem.Reservation == oModel[i].Reservation) {
							Index = i;
							oModel[i].Flag = false;
							that.getOwnerComponent().getModel("ReturnOrderModel").refresh();

						}
					}
					for (var i in oModel[Index].items) {
						for (var j in that.ResArr) {
							if (that.ResArr[j].suNo == oModel[Index].items[i].SUNo) {
								oModel[Index].items[i].AvailableStock = Number(oModel[Index].items[i].AvailableStock) +
									Number(that.ResArr[j].qnty);
								if (that.getView().getModel('listModel').getData().qtyCount.split("/")[0] == that.getView().getModel('listModel').getData().qtyCount
									.split("/")[1]) {
									var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]);
								} else {
									var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
										'listModel').getData().qtyCount.split("/")[0])
								}
								// 								oModel[Index].OpenQuantity = Number(oModel[Index].OpenQuantity )+RemQnty;
								oModel[Index].ResvnItmRequiredQtyInBaseUnit = RemQnty;
								oModel[Index].ResvnItmWithdrawnQtyInBaseUnit = RemQnty;
								listModel.getData()['selectedListItem']['ResvnItmWithdrawnQtyInBaseUnit'] = RemQnty;
								// oModel[Index].ItemText = itemText;
								oModel[Index].Flag = false;
								// 								if (oModel[Index].items[i].AvailableStock == 0) {
								// 									oModel[Index].items[i].Flag = false;
								// 									// model[that.index].items.splice(i, 1);
								// 								}
								// that.getView().getModel('IssueOrderModel').refresh();

							}
						}
					}
					that.getOwnerComponent().getModel("ReturnOrderModel").refresh();
					var IssueIndex, ReturnIndex;
					var issueModel = that.getOwnerComponent().getModel("IssueOrderModel").getData().ReservationItemsSet;
					// 					for (var i in oModel) {
					for (var j in issueModel) {
						if (oModel[Index].Reservation === issueModel[j].Reservation) {
							IssueIndex = j;
							// 								ReturnIndex = i;
							if (that.getView().getModel('listModel').getData().qtyCount.split("/")[0] == that.getView().getModel('listModel').getData().qtyCount
								.split("/")[1]) {
								var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]);
							} else {
								var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
									'listModel').getData().qtyCount.split("/")[0]);
							}
							issueModel[j].OpenQuantity = Number(issueModel[j].OpenQuantity) + Number(that.getView().getModel(
								'listModel').getData().qtyCount.split("/")[0]) + ".000";
							issueModel[j].Flag == false ? issueModel[j].Flag = "true" : issueModel[j].Flag;
							// issueModel[j].ItemText = itemText;
						}
					}
					// 					}
					oModel[Index].items = issueModel[IssueIndex].items;
					issueModel[IssueIndex].ReqDate = oModel[Index].ReqDate;
					for (j in issueModel[IssueIndex].items) {
						if (issueModel[IssueIndex].items[j].AvailableStock == 0) {
							issueModel[IssueIndex].items[j].Flag = false;
						} else {
							issueModel[IssueIndex].items[j].Flag = "true";
						}

					}
					oModel.splice(Index, 1);
					that.getView().getModel("listModel").refresh();
					that.getView().getModel("IssueOrderModel").refresh();
					that.getView().getModel("ReturnOrderModel").refresh();
					that.onClearPress();
					that.getList(false);
					sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
					sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
					var vmsg = sap.ui.getCore().TO + " " + "TO has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
						"MatDoc has been created ";
					util.showErrorDialog("success", vmsg, null, function () {
						sampleicontabId.getItems()[1].setEnabled(false);
						sampleicontabId.setSelectedKey("order_List");
						sampleicontabId.fireSelect();
						// that.byId("totalCnt").setText("Total " + listModel.getData().items.length + " items");
						that.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
							0].getItems()[0].setValue("");
						that.onListLiveSearch();
						that.getView().byId("btnScan").setVisible(false);

					});
				} else {

					var Index;

					var oModel = that.getOwnerComponent().getModel("ReturnOrderModel").getData().data;
					for (var i in oModel) {
						if (listModel.getData().selectedListItem.Reservation == oModel[i].Reservation) {
							Index = i;
							// 							oModel[i].Flag = false;
							that.getOwnerComponent().getModel("ReturnOrderModel").refresh();

						}
					}
					for (var i in oModel[Index].items) {
						for (var j in that.ResArr) {
							if (that.ResArr[j].suNo == oModel[Index].items[i].SUNo) {
								oModel[Index].items[i].AvailableStock = Number(oModel[Index].items[i].AvailableStock) +
									Number(that.ResArr[j].qnty);
								if (that.getView().getModel('listModel').getData().qtyCount.split("/")[0] == that.getView().getModel('listModel').getData().qtyCount
									.split("/")[1]) {
									var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]);
								} else {
									var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
										'listModel').getData().qtyCount.split("/")[0])
								}
								// 								oModel[Index].OpenQuantity = Number(oModel[Index].OpenQuantity )+RemQnty;
								oModel[Index].ResvnItmRequiredQtyInBaseUnit = RemQnty;
								oModel[Index].ResvnItmWithdrawnQtyInBaseUnit = RemQnty;
								listModel.getData()['selectedListItem']['ResvnItmWithdrawnQtyInBaseUnit'] = RemQnty;
								// oModel[Index].ItemText = itemText;
								oModel[Index].ResvnItmRequiredQtyInBaseUnit >= 1 ? oModel[Index].Flag = "true" : oModel[Index].Flag = false;
								// 								if (oModel[Index].items[i].AvailableStock == 0) {
								// 									oModel[Index].items[i].Flag = false;
								// 									// model[that.index].items.splice(i, 1);
								// 								}
								// that.getView().getModel('IssueOrderModel').refresh();

							}
						}
					}
					that.getOwnerComponent().getModel("ReturnOrderModel").refresh();
					var IssueIndex, ReturnIndex;
					var issueModel = that.getOwnerComponent().getModel("IssueOrderModel").getData().ReservationItemsSet;
					//for(var i in oModel){
					for (var j in issueModel) {
						if (oModel[Index].Reservation === issueModel[j].Reservation) {
							IssueIndex = j;
							//ReturnIndex=i; 
							if (that.getView().getModel('listModel').getData().qtyCount.split("/")[0] == that.getView().getModel('listModel').getData().qtyCount
								.split("/")[1]) {
								var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]);
							} else {
								var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]) - Number(that.getView().getModel(
									'listModel').getData().qtyCount.split("/")[0]);
							}
							issueModel[j].OpenQuantity = Number(issueModel[j].OpenQuantity) + Number(that.getView().getModel(
								'listModel').getData().qtyCount.split("/")[0]) + ".000";
							issueModel[j].Flag == false ? issueModel[j].Flag = "true" : issueModel[j].Flag;
							// issueModel[j].ItemText = itemText;
						}
						//	}
					}
					oModel[Index].items = issueModel[IssueIndex].items;
					issueModel[IssueIndex].ReqDate = oModel[Index].ReqDate;
					for (j in issueModel[IssueIndex].items) {
						if (issueModel[IssueIndex].items[j].AvailableStock == 0) {
							issueModel[IssueIndex].items[j].Flag = false;
						} else {
							issueModel[IssueIndex].items[j].Flag = "true";
						}

					}
					that.getView().getModel("listModel").refresh();
					that.getView().getModel("IssueOrderModel").refresh();
					that.getView().getModel("ReturnOrderModel").refresh();
					that.onClearPress();
					that.getList(true);
					sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
					sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
					var vmsg = sap.ui.getCore().TO + " " + "TO has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
						"MatDoc has been created ";
					util.showErrorDialog("success", vmsg, null, function () {

					});
				}

			};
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

		// 		onSave: function () {
		// 			var that = this;
		// 			var saveFunc = function () {
		// 				var validatedSUArr = that.getView().getModel('listModel').getData().validatedSUArr;
		// // 				var scanedBin = that.getView().getModel("binModel").getData().items[0].StoBin;
		// 				var listModel = that.getView().getModel('listModel');
		// 				var tempArr = [];
		// 				var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
		// 					pattern: "yyyy-MM-ddTHH:mm:ss"
		// 				});
		// 				//var todayDate = dtFormat.format(new Date());
		// 				validatedSUArr.forEach(function (obj) {
		// 					var tempObj = {
		// 						"Batch": obj.Batch,
		// 						"CreatedOn": dtFormat.format(obj.CreatedOn),
		// 						"DestActualQty": obj.DestActualQty,
		// 						"DestinationSU": obj.DestinationSU,
		// 						"DestStorageBin": obj.DestStorageBin,
		// 						"DestStorageSection": obj.DestStorageSection,
		// 						"DestStorageType": obj.DestStorageType,
		// 						"DestTargetQty": obj.DestTargetQty,
		// 						"GRNo": obj.GRNo,
		// 						//"LabelCount": 0,
		// 						"MatDesc": obj.MatDesc,
		// 						"material": obj.material,
		// 						"MovType": obj.MovType,
		// 						"plant": obj.plant,
		// 						"Qty": obj.Qty,
		// 						"QtyUnit": obj.QtyUnit,
		// 						"ScanBin": obj.ScanBin,
		// 						"SourceBin": obj.SourceBin,
		// 						"SourceType": obj.SourceType,
		// 						"StrLoc": obj.StrLoc,
		// 						"ToConfirmflag": obj.ToConfirmflag,
		// 						"TODate": dtFormat.format(obj.TODate),
		// 						"TOItem": obj.TOItem,
		// 						"TONo": obj.TONo,
		// 						"WhsNo": obj.WhsNo
		// 					};
		// 					tempArr.push(tempObj);
		// 				});

		// 				for (var i in listModel.getData().items) {
		// 						if (listModel.getData().selectedListItem.Reservation == listModel.getData().items[i].Reservation) {
		// 								var model = listModel.getData().items;
		// // 					var itemText = that.getView().byId("itemText").getValue();
		// 					for (var i in model[that.index].items) {
		// 						if (that.getView().getModel('listModel').getData().selectedListItem.Reservation == model[that.index].Reservation) {
		// 							for (var j in that.ResArr) {
		// 								if (that.ResArr[j].suNo == model[that.index].items[i].SUNo) {
		// 									model[that.index].items[i].AvailableStock = Number(model[that.index].items[i].AvailableStock) + Number(that.ResArr[j].qnty);
		// 									var RemQnty = Number(that.getView().getModel('listModel').getData().qtyCount.split("/")[1]);
		// 									model[that.index].ResvnItmRequiredQtyInBaseUnit = Number(model[that.index].ResvnItmRequiredQtyInBaseUnit)-RemQnty;
		// 									model[that.index].ResvnItmWithdrawnQtyInBaseUnit = Number(model[that.index].ResvnItmWithdrawnQtyInBaseUnit)-RemQnty;

		// // 									model[that.index].ItemText = itemText;
		// 									if (model[that.index].items[i].AvailableStock == 0) {
		// 										model[that.index].items[i].Flag = false;
		// 										// model[that.index].items.splice(i, 1);
		// 									}
		// 									that.getView().getModel('listModel').refresh();

		// 								}
		// 							}

		// 						}
		// 					}
		// // 							listModel.getData().items.splice(i, 1);
		// 							listModel.refresh();
		// // 							btnClrId.setVisible(false);
		// // 							btnSaveId.setVisible(false);
		// 							that.onClearPress();
		// 							sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
		// 							var vmsg = "Issue order " + sap.ui.getCore().TO + " confirmed successfully.";
		// 							util.showErrorDialog("success", vmsg, null);
		// // 							sampleicontabId.getItems()[1].setEnabled(false);
		// // 							sampleicontabId.setSelectedKey("order_List");
		// // 							sampleicontabId.fireSelect();
		// 							that.byId("totalCnt").setText("Total " + listModel.getData().items.length + " items");
		// 							that.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
		// 								0].getItems()[0].setValue("");
		// 							that.onListLiveSearch();
		// 						}
		// 					}

		// 					var oModel = that.getOwnerComponent().getModel("IssueOrderModel").getData();
		// 					for (var j in oModel.ReservationItemsSet) {
		// 						if (listModel.getData().selectedListItem.Reservation == oModel.ReservationItemsSet[j].Reservation) {
		// 							oModel.ReservationItemsSet[j].Flag = false;
		// 							that.getOwnerComponent().getModel("IssueOrderModel").refresh();
		// 						}
		// 					}

		// 				// 	"content-ID": that.contentID
		// 				// };
		// 				// oModel.setHeaders(headers);

		// 				for (var i = 0; i < tempArr.length; i++) {
		// 					var sUrl = "/SUTOSet(GRNo='" + tempArr[i].GRNo + "',MovType='" + tempArr[i].MovType + "',TOItem='" + tempArr[i].TOItem +
		// 						"',TONo='" + tempArr[i].TONo + "',WhsNo='" + tempArr[i].WhsNo + "')";
		// 					batchChanges.push(oModel.createBatchOperation(sUrl, "PUT", tempArr[i]));
		// 				}
		// 				// that.getView().setBusy(true);
		// 				// oModel.addBatchChangeOperations(batchChanges);
		// 				// oModel.submitBatch(function (data) {
		// 				// 	var status = data.__batchResponses[0];
		// 				// 	if (status.hasOwnProperty("message")) {
		// 				// 		that.getView().setBusy(false);
		// 				// 		if (data.__batchResponses[0].response.body) {

		// 				// 			if (JSON.parse(data.__batchResponses[0].response.body).hasOwnProperty("error")) {
		// 				// 				var oErrorArryObj = JSON.parse(data.__batchResponses[0].response.body).error.innererror.errordetails[0];
		// 				// 				// var oErrorTitle = oErrorArryObj.pop();
		// 				// 				// var errorArry = oErrorArryObj.reverse().map(function (msg, index) {
		// 				// 				// 	return (index + 1) + ". " + msg.message;
		// 				// 				// });

		// 				// 				// var msg = errorArry.join("\n");
		// 				// 				//that.dialogOnError("error", msg, "", oErrorTitle.message ? oErrorTitle.message : "Error", null);
		// 				// 				util.showErrorDialog("error", oErrorArryObj.message);
		// 				// 			}
		// 				// 		}
		// 				// 	} else {
		// 				// 		that.getView().setBusy(false);
		// 				// 		that.contentID = (Number(that.contentID) + 1).toString();
		// 				// 		var refreshFlag = true;
		// 				// 		that.getSUTOSet(refreshFlag);
		// 				// 		//var msg1 = that.oResourceModel.getText("sunMDM_matReqsave");
		// 				// 		//util.showErrorDialog.call(that, "success", msg1, null, null);
		// 				// 	}
		// 				// }, function (err) {
		// 				// 	that.getView().setBusy(false); //console.log("Error occurred", err);
		// 				// 	//util.showErrorDialog.call(that, "error", err, null, null);
		// 				// 	util.showErrorDialog("error", err);
		// 				// });

		// 			};
		// 			var labelCountTxt = that.getView().getModel('listModel').getData().qtyCount;
		// 			var labelCountTxtArr = labelCountTxt.split("/");
		// 			if (Number(labelCountTxtArr[0]) === Number(labelCountTxtArr[1])) {
		// 				saveFunc();
		// 			} else {
		// 				var vMsg = this.oResourceModel.getText("returnAgnstOrd_isueQtyLessMsg");
		// 				util.showErrorDialog("alert", vMsg, null, function (uthat, oAction) {
		// 					if (oAction === "OK") {
		// 							saveFunc();
		// 						} else {
		// 							var oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements()[0].getFormElements()[
		// 								5].getFields()[0].getItems()[1];
		// 							oNextControl.setValue('');
		// 							oNextControl.setEnabled(true);
		// 							util.handleScanStatus(oNextControl, "Scan");
		// 							this.handleFocus(this, oNextControl);
		// 						}
		// 				}.bind(that), ["Ok", "Cancel"]);
		// 			}

		// 		},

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
		},

		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				this._oDialogs["Dialog"] = sap.ui.xmlfragment("com.timad.internalwms.Fragment.IssueOrder", this);
				this.getView().addDependent(this._oDialogs["Dialog"]);
				this._oDialogs["Dialog"].open();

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
		//@@toGetLaserScanVal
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