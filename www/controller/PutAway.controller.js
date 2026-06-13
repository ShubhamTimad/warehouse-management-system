sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/core/Fragment",
	"com/timad/internalwms/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox",
	"sap/ui/core/format/DateFormat",
	"sap/ui/model/Filter",
	"sap/ui/core/routing/History"
], function (Controller, Fragment, util, InstanceManager, MessageBox, DateFormat, Filter, History) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.PutAway", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.timad.internalwms.view.PutAway
		 */
		onInit: function () {
			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.getOwnerComponent().getRouter().getRoute("PutAway").attachPatternMatched(this.onRouteMatch, this);

			this.Flag = false;
		},
		//@@patternMatch
		onRouteMatch: function (oEvent) {
			this.ScanSU = [];
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				selectedListItem: "",
				validSU: "",
				totalData: ""
			}), "listModelPutAway");
			this.getOwnerComponent().getModel("listModelPutAway").refresh();
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				stopScanBtn: false,
				validatedSUArr: []
			}), "detailModel");
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				sortItems: [],
				groupItems: [],
				filterItems: [],
				dateItem: [{
					datePicker: ""
				}]
			}), "filterModel");
			this.searchDateObj = {
				selectedDate: "",
				hasDate: false
			};
			this.getView().byId("sampleicontab").setSelectedKey("GR_List");
			this.tempObj = {
				stopBtnFlag: false,
				suScan: false,
				totalSUTO: "",
				labScanNoSelFlag: false
			};
			var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
				0].getFields()[0].getItems()[0];
			if (searchFieldCntrl.getValue() !== "") {
				searchFieldCntrl.setValue("");
				this.getView().byId("SearchId").setValue = "";
			}
			// searchFieldCntrl.getDomRef().children[0].children[0].value = "";
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
			this.getList();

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
						// sap.ui.getCore().Clone="false" ;

						that.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
							items: []
						}), "listModelPutAway");
						that.getOwnerComponent().getModel("listModelPutAway").refresh();
						this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
							PutAway: []
						}), "oModelputAwayData");
						this.getOwnerComponent().getModel("oModelputAwayData").refresh();
					}
				}
			});
		},
		// onLogout: function () {
		// 	if (window.plugins) {
		// 		if (window.plugins.intentShim) {
		// 			window.plugins.intentShim.unregisterBroadcastReceiver();
		// 		}
		// 	}
		// 	util.logout(this, "RouteLogin");
		// },
		//@@back btn press
		onNavBack: function (oEvent) {
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "GR_List") {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				if (window.plugins) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.unregisterBroadcastReceiver();
					}
				}
			}
				util.navBack();
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "Put_Away") {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				if (this.tempObj["suScan"]) {
					this.tempObj["suScan"] = false;
					var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						0].getItems()[0];
					srchField.setValue("").fireLiveChange();
				}
				this.onClearPress();
				var titleText = this.oResourceModel.getText("putAway_GRList");
				oEvent.getSource().getParent().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").setSelectedKey("GR_List");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},
		//@@set max date as today's date in calender
		getTodayDate: function (oEvent) {
			oEvent.getSource().setMaxDate(new Date());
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
						new sap.ui.model.Filter("MaterialDocument", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("MaterialAndDesc", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("SupplierAndName", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("GR_GRItem", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("QuantityInBaseUnit", sap.ui.model.FilterOperator.Contains, searchObject)
					]
				}));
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
					if (filterKey === "GRItem") {
						filterKey = "GR_GRItem";
					}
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
			// util.viewSettingDlg(this,"/PutawayListSet","/#PutawayList/",["MaterialAndDesc","SupplierAndName"]);
			var listModelPutAway = this.getOwnerComponent().getModel('listModelPutAway');
			var filterModel = this.getView().getModel("filterModel");
			filterModel.getData().filterItems = [];
			filterModel.getData().sortItems = [];
			filterModel.getData().dateItem = [{
				datePicker: ""
			}];
			filterModel.refresh();

		},
		//@@handle cancel event of view setting dlg
		handleCancel: function () {
			this.viewSettingDlg();
		},
		//@@to get list of GR
		getList: function (refreshFlag) {
			var oModel = this.getOwnerComponent().getModel("oModelputAwayData");
			var listModelPutAway = this.getOwnerComponent().getModel('listModelPutAway');
			var oDialog = util.showLoader();
			var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "dd.MM.yyyy"
			});
			var todayDate = dtFormat1.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat1.format(new Date(this.searchDateObj["selectedDate"]));
			}
			if (oModel !== undefined) {
				var ReservationItemsSet = oModel.getData().PutAway;

				var filteredd = ReservationItemsSet.filter(function (item) {
					return item.PostingDate === todayDate;
				});
				if (filteredd.length > 0) {
					listModelPutAway.getData()["items"] = filteredd;
					listModelPutAway.getData()["validSU"] = filteredd[0].items;

					listModelPutAway.refresh();
					listModelPutAway.setSizeLimit(filteredd.length);
				} else {
					listModelPutAway.getData()["items"] = filteredd;
					// listModelPutAway.getData()["validSU"]=filteredd[0].items;

					listModelPutAway.refresh();
					listModelPutAway.setSizeLimit(filteredd.length);
				}
			}
			this.viewSettingDlg();
			// var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			// var aFilter1 = new sap.ui.model.Filter({
			// 	filters: [
			// 		new sap.ui.model.Filter("SUStorageBin", "EQ", 'GRBIN'),
			// 	//	new sap.ui.model.Filter("UserID", "EQ", userId),
			// 		new sap.ui.model.Filter("PrintDone", "EQ", true),
			// 		new sap.ui.model.Filter("CreationDate", "EQ", todayDate)
			// 	],
			// 	and: true
			// });
			// oDialog.open();
			// oModel.read("/PutawayListSet", {
			// 	filters: [aFilter1],
			// 	success: function (oResponse) {
			// 		oDialog.close();
			// 		var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
			// 			pattern: "dd.MM.yyyy"
			// 		});
			// 		var resArr = [];
			// 		var map = {};
			// 		listModelPutAway.getData()["totalData"] = oResponse.results;
			// 		listModelPutAway.refresh();
			// 		oResponse.results.forEach(function (obj) {
			// 			var mergedVal = obj.MaterialDocument + "-" + obj.MaterialDocumentItem;
			// 			if (!map.hasOwnProperty(mergedVal)) {
			// 				map[mergedVal] = obj;
			// 				var formatedDate = dtFormat1.format(obj.PostingDate);
			// 				obj["PostingDate"] = formatedDate;
			// 				obj["GR_GRItem"] = obj.MaterialDocument + "/" + obj.MaterialDocumentItem;
			// 				resArr.push(obj);
			// 			}
			// 		});
			// 		listModelPutAway.getData()["items"] = resArr;
			// 		listModelPutAway.refresh();
			// 		var obj1 = {};
			// 		oResponse.results.forEach(function (obj) {
			// 			if (!obj1.hasOwnProperty(obj.MaterialDocument)) {
			// 				obj1[obj.MaterialDocument] = [];
			// 			}
			// 			obj1[obj.MaterialDocument].push(obj);
			// 		});
			// 		listModelPutAway.getData()["validSU"] = obj1;
			// 		listModelPutAway.refresh();
			// 		listModelPutAway.setSizeLimit(resArr.length);
			// 		if (refreshFlag) {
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
		},
		//@@toSetValidBinData2Model
		bindBin: function (oResponse) {
			var that = this;
			that.getView().setModel(new sap.ui.model.json.JSONModel({
				items: oResponse
			}), "binModel");
		},
		onValidateSUBtn: function (oEvent) {
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var sectionTab = formEle[j].getFormElements();
			sectionTab[4].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue().trim()
			});
		},
		onValidateBinBtn: function (oEvent) {
			var model = this.getOwnerComponent().getModel('listModelPutAway').getData()['selectedListItem'];
			var oControl = oEvent.getSource().getParent().getItems()[1].getValue();
			if (this.Flag == true) {
				this.Flag = false;
				if (model.SUStorageBin == oControl) {
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Success", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Success");
				}else if (model.SUStorageBin1 == oControl) {
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Success", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Success");
				}
				else if (model.SUStorageBin2 == oControl) {
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Success", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Success");
				}
					
				
				else {
					sap.m.MessageBox.error(oControl + " Bin does not exist");
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Error", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Error");
				}
			} else {
				if (model.SUStorageBin == oControl) {
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Success", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Success");
				}else if (model.SUStorageBin1 == oControl) {
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Success", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Success");
				}
				else if (model.SUStorageBin2 == oControl) {
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Success", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Success");
				}
				else {
					sap.m.MessageBox.error(oControl + " Bin does not exist");
					util.handleScanStatus(oEvent.getSource().getParent().getItems()[1], "Error", null);
					util.setBorderColor(oEvent.getSource().getParent().getItems()[1], "Error");
				}
			}
			this.byId("btnSave").setEnabled(true);

			// var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
			// var j;
			// formEle.forEach(function (obj, index) {
			// 	if (obj.getId().search("container") !== -1) {
			// 		j = index;
			// 	}
			// });
			// var sectionTab = formEle[j].getFormElements();
			// sectionTab[5].getFields()[0].getItems()[1].fireSearch({
			// 	query: oEvent.getSource().getParent().getItems()[1].getValue().trim()
			// });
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
								switch (atemp[i]) {
								case "Material":
									filters.push(
										new sap.ui.model.Filter(
											atemp[i], "EQ", this.getView().getModel('detailModel').getData().items.material
										));
									break;
								case "WhNo":
									filters.push(
										new sap.ui.model.Filter(
											atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0].warehouse
										));
									break;
								case "Plant":
									filters.push(
										new sap.ui.model.Filter(
											atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0].plant
										));
									break;
								}
							}
						}
					}
					url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
					util.readData.call(this, {
						url: url,
						filters: filters,
						success: function (oResponse) {
							oDialog.close();
							if (oResponse.results.length > 0) {
								oControl.setEnabled(false);
								oButton.setEnabled(false);
								util.setBorderColor(oControl, "None");
								util.setBorderColor(oControl, "Success");
								if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
									this.bindBin(oResponse.results);
								}
								if (oControl.getCustomData()[1].getValue() === "Save") {
									util.handleScanStatus(oControl, "Success", null);
									this.getView().byId("btnSave").setEnabled(true);
								} else {
									var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
									var j;
									formEle.forEach(function (obj, index) {
										if (obj.getId().search("container") !== -1) {
											j = index;
										}
									});
									var sectionTab = formEle[j].getFormElements();
									var oNextControl = sectionTab[oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
									util.handleScanStatus(oControl, "Success", oNextControl);
									this.handleFocus(this, oNextControl);
								}
							} else {
								var sText;
								util.handleScanStatus(oControl, "Error", null);
								if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
									navigator.vibrate([200, 100, 200]);
								}
								var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
								if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
									sText = this.oResourceModel.getText("suBinScan_binErrMsg");
								}
								util.showErrorDialog("error", sText, null, null, null, title);
								util.setBorderColor(oControl, "Error");
							}
						}.bind(this),
						error: function (err) {
							oDialog.close();
							var errMsg = null;
							if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
								504) {
								errMsg = err.message;
							}
							if (err.responseText) {
								errMsg = JSON.parse(err.responseText).error.message.value;
							}
							util.showErrorDialog("error", errMsg, null, null, null, "Error");
							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								navigator.vibrate([200, 100, 200]);
							}
						}
					});
				} else {
					if (oControl.getCustomData()[1].getValue() === "Save") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSave").setEnabled(true);
					} else {
						this.validateSU(oControl);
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
			var suVal = oControl.getValue().trim();
			var validatedSUArr = that.getView().getModel('detailModel').getData().validatedSUArr;
			if (validatedSUArr.length > 0) {
				for (var i = 0; i < validatedSUArr.length; i++) {
					if (validatedSUArr[i].SUNo === suVal) {
						var vMsg = "Label is scanned already";
						util.showErrorDialog("information", vMsg);
						oControl.setValue("");
						oControl.getDomRef().children[0].children[0].value = "";
						util.handleScanStatus(oControl, "Scan");
						that.handleFocus(that, oControl);
						break;
					} else {
						that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
						break;
					}
				}
			} else {
				that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
			}
		},
		handleValidationForSU: function (that, oControl, suVal, validatedSUArr) {
			this.ScanSU.push(suVal);
			var SUTOSetModel = that.getView().getModel("SUTOSetModel");
			var SUToArr = SUTOSetModel.getData().SUTOSetModel;
			that.validatedSU = "";
			for (var i = 0; i < SUToArr.length; i++) {
				if (SUToArr[i].SUNo === suVal) {
					that.validatedSU = SUToArr[i];
					validatedSUArr.push(SUToArr[i]);
					that.getView().getModel("detailModel").getData().items = SUToArr[i];
					that.getView().getModel("detailModel").refresh();
					var labelCountTxt = that.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
					that.labelCountTxtArr = labelCountTxt.split("/");
					var diffVal = "",
						labelCnt = "",
						oNextControl = "",
						formEle = "",
						j,
						vMsg;
					if (Number(that.labelCountTxtArr[1]) === 1) {
						diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
						that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
						labelCnt = that.labelCountTxtArr.join('/');
						that.getView().getModel('SUTOSetModel').getData().SUTOSetCount = labelCnt;
						that.getView().getModel('SUTOSetModel').refresh();
						formEle = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
						formEle.forEach(function (obj, index) {
							if (obj.getId().search("container") !== -1) {
								j = index;
							}
						});
						oNextControl = formEle[j].getFormElements()[oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
						that.handleFocus(that, oNextControl);
					} else {
						if (that.tempObj["stopBtnFlag"]) {
							that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + 1;
							labelCnt = that.labelCountTxtArr.join('/');
							that.getView().getModel('SUTOSetModel').getData().SUTOSetCount = labelCnt;
							that.getView().getModel('SUTOSetModel').refresh();
							if (that.labelCountTxtArr[0] === Number(that.labelCountTxtArr[1])) {
								that.tempObj["stopBtnFlag"] = false;
								that.getView().getModel('detailModel').getData().stopScanBtn = false;
								that.getView().getModel('detailModel').refresh();
								formEle = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
								// var j;
								formEle.forEach(function (obj, index) {
									if (obj.getId().search("container") !== -1) {
										j = index;
									}
								});
								oNextControl = formEle[j].getFormElements()[5].getFields()[0].getItems()[1];
								util.handleScanStatus(oControl, "Success", oNextControl);
								that.handleFocus(that, oNextControl);
							} else {
								oControl.setValue("");
								oControl.getDomRef().children[0].children[0].value = "";
								util.handleScanStatus(oControl, "Scan");
								that.handleFocus(that, oControl);
							}
						} else {
							vMsg = "Do you want to scan individual label?";
							util.showErrorDialog("confirm", vMsg, null, function (uthat, oAction) {
								if (oAction === "No") {
									diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
									that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
									labelCnt = that.labelCountTxtArr.join('/');
									that.getView().getModel('SUTOSetModel').getData().SUTOSetCount = labelCnt;
									that.getView().getModel('SUTOSetModel').refresh();
									formEle = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
									// var j;
									formEle.forEach(function (obj, index) {
										if (obj.getId().search("container") !== -1) {
											j = index;
										}
									});
									oNextControl = formEle[j].getFormElements()[oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
									util.handleScanStatus(oControl, "Success", oNextControl);
									that.handleFocus(that, oNextControl);
									var validSUArr = that.getView().getModel('detailModel').getData().validatedSUArr;
									var SUTOArr = that.getView().getModel("SUTOSetModel").getData().SUTOSetModel;
									SUTOArr.forEach(function (obj) {
										if (validSUArr[0].SUNo !== obj.SUNo) {
											validSUArr.push(obj);
										}
									});
									that.getView().getModel('detailModel').refresh();
								} else {
									that.tempObj["stopBtnFlag"] = true;
									that.getView().getModel('detailModel').getData().stopScanBtn = true;
									that.getView().getModel('detailModel').refresh();
									that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + 1;
									labelCnt = that.labelCountTxtArr.join('/');
									that.getView().getModel('SUTOSetModel').getData().SUTOSetCount = labelCnt;
									that.getView().getModel('SUTOSetModel').refresh();
									oControl.setValue("");
									oControl.getDomRef().children[0].children[0].value = "";
									oControl.fireLiveChange();
									util.handleScanStatus(oControl, "Scan");
									that.handleFocus(that, oControl);
								}
							}.bind(that), ["Yes", "No"]);
						}
					}
					break;
				}
			}
			if (Object.keys(that.validatedSU).length === 0) {
				vMsg = "Invalid Label."; //No SU found for this GR.
				util.showErrorDialog("information", vMsg);
				util.handleScanStatus(oControl, "Error");
				that.handleFocus(that, oControl);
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
		//@@toStopIndividualScan
		onStopScanBtnPress: function () {
			this.tempObj["stopBtnFlag"] = false;
			this.Flag = true;
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var sectionTab = formEle[j].getFormElements();
			var oControl = sectionTab[4].getFields()[0].getItems()[1];
			oControl.setValue(this.validatedSU.SUNo);
			var k;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					k = index;
				}
			});
			var sectionTab1 = formEle[k].getFormElements();
			var oNextControl = sectionTab1[5].getFields()[0].getItems()[1];
			util.handleScanStatus(oControl, "Success", oNextControl);
			this.handleFocus(this, oNextControl);
			this.getView().getModel('detailModel').getData().stopScanBtn = false;
			this.getView().getModel('detailModel').refresh();
		},
		//@@handleSelectListItem
		onListPress: function (oEvent) {
			var that = this;
			var icontab = this.getView().byId("sampleicontab");
			var oListItem = oEvent.getSource().getBindingContext('listModelPutAway').getObject();
			that.index = oEvent.getSource().getBindingContext("listModelPutAway").getPath().split("/")[2];
			this.getOwnerComponent().getModel('listModelPutAway').getData()['selectedListItem'] = oListItem;
			this.getOwnerComponent().getModel('listModelPutAway').getData()["validSU"] = oListItem.items;
			this.getOwnerComponent().getModel('listModelPutAway').refresh();
			this.handleSUValFunc();
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			var titleText = this.oResourceModel.getText("putAway_putaway");
			icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			util.onNextIconTab(this, icontab);
		},
		handleSUValFunc: function () {
			var that = this;
			var validSUobj = this.getOwnerComponent().getModel('listModelPutAway').getData().validSU,
				selectedGR = this.getOwnerComponent().getModel('listModelPutAway').getData().selectedListItem["MaterialDocument"],
				selectedGRItem = this.getOwnerComponent().getModel('listModelPutAway').getData().selectedListItem["MaterialDocumentItem"];
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				SUTOSetModel: validSUobj,
				SUTOSetCount: '0/' + validSUobj.length
			}), "SUTOSetModel");
			this.tempObj["totalSUTO"] = validSUobj.length;
			this.getView().getModel('SUTOSetModel').setSizeLimit(validSUobj.length);
			// 			for (var key in validSUobj) {
			// 				if (key === selectedGR) {
			// 					var tempArr = [];
			// 					validSUobj[key].forEach(function (item) {
			// 						if (item.MaterialDocumentItem === selectedGRItem) {
			// 							tempArr.push(item);
			// 						}
			// 					});

			// 				}
			// 			}
		},
		//@@handleIconTabSelection
		onSelectIconTab: function (oEvent) {
			var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				titleText = this.oResourceModel.getText("putAway_putaway");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				if (this.tempObj["suScan"]) {
					this.tempObj["suScan"] = false;
					var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
						0].getItems()[0];
					srchField.setValue("").fireLiveChange();
				}
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				titleText = this.oResourceModel.getText("putAway_GRList");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},
		//@@toClearAllValuesFromPutAwayScreen
		onClearPress: function () {
			this.tempObj["stopBtnFlag"] = false;
			this.ScanSU = [];
			// 	this.getView().setModel(new sap.ui.model.json.JSONModel({
			// 	items: []
			// }), "listModelPutAway");
			// this.getView().getModel("listModelPutAway").refresh();

			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				stopScanBtn: false,
				validatedSUArr: []
			}), "detailModel");
			if (this.getView().getModel("SUTOSetModel") !== undefined) {
				this.getView().getModel("SUTOSetModel").getData().SUTOSetCount = '0/' + this.tempObj["totalSUTO"];
				this.getView().getModel("SUTOSetModel").refresh();
			}
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: ""
			}), "binModel");
			var first = 0;
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
			var j;
			this.byId("btnSave").setEnabled(false);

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
						formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(true);
						first = 1;
						util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Scan", null);
					} else {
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
			var arr = [];
			var TO = 30000000001;
			var TO = 30000000001 + this.cnt;
			sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
			// var model = (this.getView().getModel("SUTOSetModel").getData().SUTOSetCount.split("/"));
			// for (var i = 0; i < Number(model[0]); i++) {
			// 	var obj = {
			// 		TO: "0000000" + Math.floor((Math.random() * 100000) + 1)

			// 	};
			// 	arr.push(obj);
			// }
			// for (var j in arr) {
			// 	if (j == 0) {
			// 		TO = TO + " " + arr[j].TO;
			// 	} else {
			// 		TO = TO + ", " + arr[j].TO;
			// 	}
			// 	// 					sap.m.MessageBox.success("TO "+arr[j].TO +","+ "confirmed successfully");
			// }
		

			var SUCount = this.getView().getModel("SUTOSetModel").getData().SUTOSetCount;
			var labelCount = SUCount.split("/");
			if (labelCount[0] !== labelCount[1]) {
				var model = this.getView().getModel("SUTOSetModel").getData().SUTOSetCount;
				var lblCnt = Number(labelCount[1]) - Number(labelCount[0]);
				model = '0/' + lblCnt;
				this.getView().getModel("SUTOSetModel").refresh();
				this.tempObj.totalSUTO = lblCnt;
				var sumodel = this.getOwnerComponent().getModel("listModelPutAway").getData().validSU;
				for (var i in sumodel) {
					for (var j in this.ScanSU) {
						if (sumodel[i].SUNo == this.ScanSU[j]) {
							sumodel.splice(i, 1);
						}
					}
				}
				this.getOwnerComponent().getModel("listModelPutAway").refresh();

			} else {
				this.getOwnerComponent().getModel("oModelputAwayData").getData().PutAway.splice(that.index, 1);
				this.getOwnerComponent().getModel("oModelputAwayData").refresh();
				this.getOwnerComponent().getModel("listModelPutAway").getData().items.splice(that.index, 1);
				this.getOwnerComponent().getModel("listModelPutAway").refresh();
			}
			this.byId("countPutaway").setText("Total " + this.getView().getModel("listModelPutAway").getData().items.length + " items");

			// this.getView().byId("").setText()

			sap.m.MessageBox.success("TO " + sap.ui.getCore().TO + " confirmed successfully");
			this.getView().byId("sampleicontab").getParent().getCustomHeader().getContentLeft()[0].firePress();
			// this.getList();
			this.onClearPress();

			// var validPost = function () {
			// 	var errorMaintainFlag = true;
			// 	var validatedSUArr = that.getView().getModel('detailModel').getData().validatedSUArr;
			// 	var scanedBin = that.getView().getModel("binModel").getData().items[0].StoBin;
			// 	var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
			// 		pattern: "yyyy-MM-ddTHH:mm:ss"
			// 	});
			// 	var oTempPostObj = {},
			// 		oUrl = {};
			// 	oUrl.normal = [];
			// 	oTempPostObj.normal = [];
			// 	for (var i = 0; i < validatedSUArr.length; i++) {
			// 		oUrl.normal.push("/SUTOSet(GRNo='" + validatedSUArr[i].MaterialDocument + "',MovType='" + validatedSUArr[i].GoodsMovementType +
			// 			"',TOItem='" +
			// 			validatedSUArr[i].SUToItem +
			// 			"',TONo='" + validatedSUArr[i].SUToNum + "',WhsNo='" + validatedSUArr[i].WhsNo + "')");
			// 		oTempPostObj.normal.push({
			// 			"AvailableStock": validatedSUArr[i].SUAvailableStock,
			// 			"Batch": validatedSUArr[i].SUBatch,
			// 			"CreatedOn": dtFormat.format(validatedSUArr[i].CreationDate),
			// 			"DestActualQty": validatedSUArr[i].QuantityInBaseUnit,
			// 			"DestinationSU": validatedSUArr[i].SUNo,
			// 			"DestStorageBin": validatedSUArr[i].SUStorageBin,
			// 			"DestStorageSection": "",
			// 			"DestStorageType": validatedSUArr[i].SUStorageType,
			// 			//"DestTargetQty": "",
			// 			"GRNo": validatedSUArr[i].MaterialDocument,
			// 			//"LabelCount": 0,
			// 			"MatDesc": validatedSUArr[i].MaterialDesc,
			// 			"material": validatedSUArr[i].Material,
			// 			"MovType": validatedSUArr[i].GoodsMovementType,
			// 			"plant": validatedSUArr[i].Plant,
			// 			"Qty": validatedSUArr[i].SUTotalQty,
			// 			"QtyUnit": validatedSUArr[i].SUUoM,
			// 			"ScanBin": scanedBin,
			// 			"SourceBin": validatedSUArr[i].SUStorageBin,
			// 			"SourceType": "",
			// 			"StrLoc": validatedSUArr[i].SUStorageLocation,
			// 			//"ToConfirmflag": validatedSUArr[i].TOConfirmationDone,
			// 			//"TODate": "",//dtFormat.format(validatedSUArr[i].TODate),
			// 			"TOItem": validatedSUArr[i].SUToItem,
			// 			"TONo": validatedSUArr[i].SUToNum,
			// 			"WhsNo": validatedSUArr[i].WhsNo
			// 		});
			// 	}
			// 	that.getView().setModel(new sap.ui.model.json.JSONModel({
			// 		url: oUrl,
			// 		postObj: oTempPostObj
			// 	}), "putPayloadModel");
			// 	var oDialog = util.showLoader();
			// 	oDialog.open();
			// 	util.postData.call(that, {
			// 		url: oUrl,
			// 		payload: oTempPostObj,
			// 		success: function (oResponse) {
			// 			oDialog.close();
			// 			if (!oResponse) {
			// 				return;
			// 			} else if (oResponse.__batchResponses) {
			// 				if (oResponse.__batchResponses[0]["__changeResponses"][0]["statusCode"] === "204") {
			// 					that.toGetPutResult();
			// 				}
			// 			}
			// 		}.bind(that),
			// 		error: function (oError) {
			// 			oDialog.close();
			// 			if (errorMaintainFlag) {
			// 				errorMaintainFlag = false;
			// 				var oErrMsg = null;
			// 				if (Number(oError.statusCode) === 500 || Number(oError.statusCode) ===
			// 					503 || Number(oError.statusCode) === 504) {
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
			// 		}.bind(that)
			// 	}, "PUT");
			// };
			// var binVal = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements()[5].getFields()[
			// 	0].getItems()[1].getValue();
			// if (binVal) {
			// 	validPost();
			// }
		},
		toGetPutResult: function () {
			var sUrl = this.getView().getModel("putPayloadModel").getData().postObj.normal;
			var filters = [];
			sUrl.forEach(function (obj) {
				var tempArr = [];
				tempArr.push(new sap.ui.model.Filter("MovType", "EQ", obj.MovType));
				tempArr.push(new sap.ui.model.Filter("DestinationSU", "EQ", obj.DestinationSU));
				filters.push(tempArr);
			});
			this.resultMsg = "";
			this.arrLen = filters.length;
			this.tempCount = 0;
			var oDialog = util.showLoader();
			oDialog.open();
			util.batchReadData.call(this, {
				url: "/SUTOSet",
				filters: filters,
				success: function (oResponse) {
					if (Object.keys(oResponse).length === 0) {
						oDialog.close();
						return;
					} else {
						var resultMsg = oResponse.results[0]["ReturnToNum"];
						var tempSep = ",";
						resultMsg = resultMsg.concat(tempSep); //0001,
						this.resultMsg = this.resultMsg.concat(resultMsg);
						this.tempCount += 1;
						if (this.tempCount === this.arrLen) {
							this.resultMsg = this.resultMsg.slice(0, this.resultMsg.length - 1);
							util.showErrorDialog("success", "TO " + this.resultMsg + " confirmed successfully", null, function () {
								var SUCount = this.getView().getModel("SUTOSetModel").getData().SUTOSetCount;
								var labelCount = SUCount.split("/");
								if (labelCount[0] === labelCount[1]) {
									var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
										0].getFields()[0].getItems()[0];
									searchFieldCntrl.setValue("");
									searchFieldCntrl.fireLiveChange();
									this.getView().byId("sampleicontab").getParent().getCustomHeader().getContentLeft()[0].firePress();
									this.getList();
								} else {
									this.getList(true);
								}
							}.bind(this), null, "Success");
						}
					}
				}.bind(this),
				error: function (err) {
					oDialog.close();
					var errMsg = null;
					if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
						504) {
						errMsg = err.message;
					}
					if (err.responseText) {
						errMsg = JSON.parse(err.responseText).error.message.value;
					}
					util.showErrorDialog("error", errMsg, null, null, null, "Error");
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						navigator.vibrate([200, 100, 200]);
					}
				}.bind(this)
			});
		},
		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				this._oDialogs["Dialog"] = sap.ui.xmlfragment("com.timad.internalwms.Fragment.PutawayDialog", this);
				this.getView().addDependent(this._oDialogs["Dialog"]);
				// Fragment.load({
				// 	name: "com.timad.internalwms.Fragment.PutawayDialog",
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
		//@@LaserScanning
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
			} catch (error) {
				var scanErrMsg = this.oResourceModel.getText("laserScanErr");
				util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
			}
		},
		//@@handleScanedVal
		handleScannedBarcode: function (scannedValue) {
			InstanceManager.getOpenDialogs().forEach(function (f) {
				f.close();
			});
			if (this.getView().byId("sampleicontab").getSelectedKey() === 'GR_List') {
				var listData = this.getOwnerComponent().getModel("listModelPutAway").getData()["items"];
				if (listData.length > 0) {
					this.tempObj["suScan"] = true;
					var validSU = this.getOwnerComponent().getModel("listModelPutAway").getData().validSU;
					var tempAr = [];
					for (var key in validSU) {
						// 						validSU[key].forEach(function (obj) {
						if (validSU[key].SUNo === scannedValue) {
							tempAr.push(validSU[key]);
						}
						// 						});
					}
					if (tempAr.length > 0) {
						var gr_grNo = tempAr[0]["MaterialDocument"] + "/" + tempAr[0]["MaterialDocumentItem"];
						var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
							0].getItems()[0];
						srchField.setValue(gr_grNo).fireLiveChange();
						this.getView().byId("sampleicontab").getItems()[0].getContent()[1].getItems()[0].firePress();
					}
				}
			} else {
				var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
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
							if(sectionTab[i].getFields()[0].getItems()[2].getId().split("--")[1]==="binBtn"){
								this.byId("binBtn").firePress();
							}
							break;
						}
					}
				}
			}
		}
	});
});