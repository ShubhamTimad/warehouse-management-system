/*global datawedge:true*/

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

	return Controller.extend("com.timad.internalwms.controller.supplierReturn", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.timad.internalwms.view.supplierReturn
		 */
		onInit: function () {

			this.getOwnerComponent().getRouter().getRoute("supplierReturn").attachPatternMatched(this.onRouteMatch, this);
			this.Flag = false;
		},
		onRouteMatch: function (oEvent) {

			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				selectedListItem: "",
				totalData: "",
				validSU: ""
			}), "listModel");
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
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
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				inputVal: []
			}), "inputVal");
			this.getView().byId("sampleicontab").setSelectedKey("GR_List");
			this.getList();
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
			this.getView().byId("btnScan").setVisible(false);
		},
		onNavBack: function (oEvent) {
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "GR_List") {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				if (window.plugins) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.unregisterBroadcastReceiver();
					}
				}
			}
				}
				sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu");

			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "supplyReturnKey") {
				this.getView().byId("btnScan").setVisible(false);
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				var titleText = this.oResourceModel.getText("supplierReturn_TitleText");
				oEvent.getSource().getParent().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").setSelectedKey("GR_List");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}

		},
		viewSettingDlg: function () {
			var listModel = this.getView().getModel('listModel');
			var filterModel = this.getView().getModel("filterModel");
			filterModel.getData().filterItems = [];
			filterModel.getData().sortItems = [];
			filterModel.getData().dateItem = [{
				datePicker: ""
			}];
			filterModel.refresh();
			var itemObj = [{
				name: "PurchaseOrder",
				sapLabel: "PurchaseOrder"

			}, {
				name: "MaterialAndDesc",
				sapLabel: "Material - Material Description"
			}, {
				name: "SupplierAndName",
				sapLabel: "Supplier - Supplier Name"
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
					if (keyArr[i] === 'MaterialAndDesc' || keyArr[i] === 'SupplierAndName') {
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
		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				Fragment.load({
					name: "com.timad.internalwms.Fragment.SupplyReturnDialog",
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
		getList: function (flag) {
			var oModel = this.getOwnerComponent().getModel("SupplierModel");
			var listModel = this.getView().getModel('listModel');

			var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "dd.MM.YYYY"
			});
			var todayDate = "";
			todayDate = dtFormat.format(new Date());
			if (!flag) {
				if (this.searchDateObj["selectedDate"]) {
					todayDate = dtFormat.format(new Date(this.searchDateObj["selectedDate"]));
				}
			}
			// if (this.searchDateObj["selectedDate"]) {
			// 	todayDate = dtFormat.format(new Date(this.searchDateObj["selectedDate"]));
			// }

			var date = new Date();
			if (this.searchDateObj["selectedDate"] == "") {
				this.searchDateObj["selectedDate"] = dtFormat.format(date);
			}

			// if (todayDate.split(".")[0] == date.getDate() - 1) {
			// 	for (var i = 2; i < 4; i++) {
			// 		if (oModel.getData().supReturn[i].Flag == "true") {

			// 			oModel.getData().supReturn[i].PostingDate = todayDate;
			// 		} else {
			// 			oModel.getData().supReturn[i].PostingDate = "";

			// 		}
			// 	}
			// 	this.getOwnerComponent().getModel("SupplierModel").refresh();
			// }
			if (todayDate.split(".")[0] == date.getDate()) {
				for (var i = 0; i < 2; i++) {
					if (oModel.getData().supReturn[i].Flag == "true") {
						oModel.getData().supReturn[i].PostingDate = todayDate;
					} else {
						oModel.getData().supReturn[i].PostingDate = "";

					}
				}
				this.getOwnerComponent().getModel("SupplierModel").refresh();
			}
			var oResponse = oModel.getData().supReturn.filter(function (item) {
				return item.PostingDate === todayDate;
			});

			listModel.getData()["items"] = oResponse;
			var obj1 = {};
			oResponse.forEach(function (obj) {
				if (!obj1.hasOwnProperty(obj.MaterialDocument)) {
					obj1[obj.MaterialDocument] = [];
				}
				obj1[obj.MaterialDocument].push(obj);
			});

			listModel.getData()["validSU"] = obj1;
			listModel.refresh();
			listModel.setSizeLimit(oResponse.length);
			this.viewSettingDlg();

			// var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
			// 	pattern: "yyyy-MM-dd"
			// });
			// var todayDate = dtFormat1.format(new Date());
			// if (this.searchDateObj["selectedDate"]) {
			// 	todayDate = dtFormat1.format(new Date(this.searchDateObj["selectedDate"]));
			// }
			// // 			var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
			// var ReservationItemsSet = oModel.getData().supReturn;

			// var filteredd = ReservationItemsSet.filter(function (item) {
			// 	return item.PostingDate === todayDate;
			// });

			// listModel.getData()["items"] = filteredd;
			// listModel.refresh();
			// listModel.setSizeLimit(filteredd.length);
			// this.viewSettingDlg();

		},
		handleResetFilter: function (oEvent) {
			var oList = this.getView().byId("sampleicontab").getItems()[0].getContent()[1];
			var oBinding = oList.getBinding("items");
			oBinding.filter([]);
		},
		onListPress: function (oEvent) {
			var icontab = this.getView().byId("sampleicontab");
			this.index = oEvent.getSource().getBindingContextPath().split("/")[2];

			var oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			this.getView().getModel('listModel').getData()['selectedListItem'] = oListItem;
			this.getView().getModel('listModel').refresh();
			//this.getSUTOSet();
			this.handleSUValFunc();
			this.getView().byId("btnScan").setVisible(true);
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			var titleText = this.oResourceModel.getText("supplierReturn_TitleText");
			icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			util.onNextIconTab(this, icontab);
		},
		onSelectIconTab: function (oEvent) {
			var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnScan").setVisible(true);
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				titleText = this.oResourceModel.getText("supplierReturn_TitleText");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				this.getView().byId("btnScan").setVisible(false);
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				titleText = this.oResourceModel.getText("supplierReturn_TitleText");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},
		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},
		handleSUValFunc: function () {

			debugger;
			var temp = this.getView().getModel('listModel').getData().validSU;
			var validSUobj = temp,
				selectedGR = this.getView().getModel('listModel').getData().selectedListItem["MaterialDocument"],
				selectedGRItem = this.getView().getModel('listModel').getData().selectedListItem["MaterialDocumentItem"];
			for (var key in validSUobj) {
				if (key === selectedGR) {
					var tempArr = [];
					validSUobj[key].forEach(function (item) {
						if (item.MaterialDocumentItem === selectedGRItem) {
							tempArr.push(item);
						}
					});
					var temp1 = tempArr;
					this.SUData = JSON.stringify(temp1);
					var totalQty = this.getView().getModel('listModel').getData()['selectedListItem']['QuantityInBaseUnit'];
					this.getView().setModel(new sap.ui.model.json.JSONModel({
						SUTOSetModel: tempArr,
						SUTOSetCount: '0/' + totalQty,
					}), "SUTOSetModel");
					this.getView().getModel('SUTOSetModel').setSizeLimit(tempArr.length);
				}
			}

		},
		onValidateSUBtn: function (oEvent) {
			//	var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements();
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
			var j;
			formEle.forEach(function (obj, index) {
				if (obj.getId().search("container") !== -1) {
					j = index;
				}
			});
			var sectionTab = formEle[j].getFormElements();
			sectionTab[4].getFields()[0].getItems()[1].fireSearch({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});
		},
		onValidateBinBtn: function (oEvent) {
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements();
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
		//@@toValidateData
		onValidateData: function (oEvent) {
			var that = this;
			if (oEvent.getParameters().query.trim()) {
				var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				if (oControl.getCustomData()[2]) {
					oDialog.open();
					var url, filters = [];
					if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
						var SUTOSetModel = this.getView().getModel("SUTOSetModel");
						var SUToArr = SUTOSetModel.getData().SUTOSetModel;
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

					oDialog.close();

					var oResponse = this.getView().getModel("listModel").getData().items[this.index].items.filter(o => o.SUNo == this.byId("Srcfield")
						.getValue() &&
						o.Flag == "true");
					if (oResponse.length > 0) {
						oControl.setEnabled(false);
						oButton.setEnabled(false);
						util.setBorderColor(oControl, "None");
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {

							this.bindBin(oResponse);
						}

						if (oControl.getCustomData()[1].getValue() === "Save") {
							var labelCountTxt = this.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
							this.labelCountTxtArr = labelCountTxt.split("/");
							if (Number(this.labelCountTxtArr[0]) === Number(this.labelCountTxtArr[1])) {
								util.handleScanStatus(oControl, "Success", null);
								this.getView().byId("btnSave").setEnabled(true);
							} else {
								var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements()[
									4].getFields()[0].getItems()[1];
								oNextControl.setValue('');
								util.handleScanStatus(oControl, "Success", oNextControl);
								this.handleFocus(this, oNextControl);

							}
						} else {
							var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements()[
								oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
							util.handleScanStatus(oControl, "Success", oNextControl);
							this.handleFocus(this, oNextControl);
						}

						var title = "Information";
						var bin = oControl.getValue();
						var sText = " SU# " + that.CurrentSU.SUNo + "\n Quantity: " + that.CurrentSU.usedStock + "\n Storage Bin: " + bin;
						util.showErrorDialog("information", sText, null, function () {
							if (Number(this.labelCountTxtArr[0]) !== Number(this.labelCountTxtArr[1])) {
								util.handleScanStatus(oControl, "Null");
								oControl.setValue("");
							}
						}.bind(this), null, title);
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
					// 							});
				} else {
					if (oControl.getCustomData()[1].getValue() === "Save") {
						util.handleScanStatus(oControl, "Success", null);
						this.getView().byId("btnSave").setEnabled(true);
					} else {
						this.validateSU(oControl, oButton);
					}
				}
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}
		},

		bindBin: function (oEvent) {
			var that = this;

			if (oEvent.getParameters().query.trim()) {
				var validatedSUArr = this.getView().getModel('detailModel').getData().validatedSUArr;
				//validatedSUArr[validatedSUArr.length - 1].ScanBin = oResponse[0].StoBin;
				var toBin = oEvent.getParameters().query.trim();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				// 				var validatedSUArrBin=validatedSUArr[validatedSUArr.length - 1].filter(o=>o.StorageBin==toBin);
				if (toBin === validatedSUArr[validatedSUArr.length - 1].StorageBin) {

					oControl.setEnabled(false);
					oButton.setEnabled(false);
					util.setBorderColor(oControl, "None");
					validatedSUArr[validatedSUArr.length - 1].ScanBin = toBin;

					if (oControl.getCustomData()[1].getValue() === "Save") {
						var labelCountTxt = this.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
						this.labelCountTxtArr = labelCountTxt.split("/");
						if (Number(this.labelCountTxtArr[0]) === Number(this.labelCountTxtArr[1])) {
							util.handleScanStatus(oControl, "Success", null);
							this.getView().byId("btnSave").setEnabled(true);
						} else {
							var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements()[
								4].getFields()[0].getItems()[1];
							oNextControl.setValue('');
							util.handleScanStatus(oControl, "Success", oNextControl);
							this.handleFocus(this, oNextControl);

						}
					} else {
						var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements()[
							oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
						this.handleFocus(this, oNextControl);
					}

					var title = "Information";
					var bin = oControl.getValue();
					var sText = " SU# " + that.CurrentSU.SUNo + "\n Quantity: " + that.CurrentSU.usedStock + "\n Storage Bin: " + bin;
					util.showErrorDialog("information", sText, null, function () {
						if (Number(this.labelCountTxtArr[0]) !== Number(this.labelCountTxtArr[1])) {
							util.handleScanStatus(oControl, "Null");
							oControl.setValue("");
						}
					}.bind(this), null, title);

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
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}

			// this.getView().setModel(new sap.ui.model.json.JSONModel({
			// 	items: oResponse
			// }), "binModel");

		},

		//@@toValidateSU
		validateSU: function (oControl, oButton) {
			var that = this;
			var suVal = oControl.getValue();
			var validatedSUArr = that.getView().getModel('detailModel').getData().validatedSUArr;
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
					that.handleFocus(that, oControl);
				} else {
					that.handleValidationForSU(that, oControl, suVal, validatedSUArr, oButton);
				}
			} else {
				that.handleValidationForSU(that, oControl, suVal, validatedSUArr, oButton);
			}
		},
		handleValidationForSU: function (that, oControl, suVal, validatedSUArr, oButton) {
			var that = this;
			var SUTOSetModel = that.getView().getModel("SUTOSetModel");
			var SUToArr = SUTOSetModel.getData().SUTOSetModel[0].items;
			var validatedSU = "";
			this.getOwnerComponent().getModel("inputVal").getData().inputVal = "";
			var labelCountTxt = that.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
			that.labelCountTxtArr = labelCountTxt.split("/");
			var diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
			for (var i = 0; i < SUToArr.length; i++) {
				if (SUToArr[i].SUNo === suVal) {

					var msgTxt = "";
					if (SUToArr[i].StockRemoveInd) {
						msgTxt += "Storage Bin blocked for stock Removals \n";
					}
					if (SUToArr[i].InvActiveInd) {
						msgTxt += "Physical Inventory Document Active";
					}
					if (SUToArr[i].StockRemoveInd || SUToArr[i].InvActiveInd) {
						util.showErrorDialog("information", msgTxt);
						oControl.setValue("");
						oControl.getDomRef().children[0].children[0].value = "";
						oButton.setEnabled(false);
						util.handleScanStatus(oControl, "Scan");
						return;
					}

					validatedSU = SUToArr[i];
					var oDialog = new sap.m.Dialog({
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
												text: SUToArr[i].AvailableStock,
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
												value: "{inputVal>/inputVal/0/inputValue}",
												width: "95%",
												type: "Number",
												liveChange: function (oEvent) {
													var val = +oEvent.getSource().getValue();
													if (val > +SUToArr[i].SUAvailableStock || val <= 0 || val === NaN || val > diffVal) {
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
												},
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
								var userInput = Number(oEvent.getSource().getParent().getContent()[0].getItems()[2].getItems()[1].getValue());
								validatedSU = SUToArr[i];
								var labelCountTxt = that.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
								that.labelCountTxtArr = labelCountTxt.split("/");
								var diffVal = "",
									labelCnt = "",
									oNextControl = "";
								diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
								if (userInput >= diffVal) {
									that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
									labelCnt = that.labelCountTxtArr.join('/');
									SUTOSetModel.getData().SUTOSetCount = labelCnt;
									SUToArr[i]["usedStock"] = diffVal;
								} else if (userInput < diffVal) {
									that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + userInput;
									labelCnt = that.labelCountTxtArr.join('/');
									SUTOSetModel.getData().SUTOSetCount = labelCnt;
									SUToArr[i]["usedStock"] = userInput;
								}
								SUToArr[i]["DestActualQty"] = (SUToArr[i]["usedStock"]).toString();
								SUTOSetModel.refresh();
								that.CurrentSU = SUToArr[i];
								validatedSUArr.push(SUToArr[i]);
								oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements()[
									oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
								util.handleScanStatus(oControl, "Success", oNextControl);
								that.handleFocus(that, oNextControl);
								oDialog.close();
								oDialog.destroy(true);
							}
						}),
						endButton: new sap.m.Button({
							text: "Cancel",
							press: function () {
								oDialog.close();
								oDialog.destroy(true);
							}
						})
					});
					oDialog.open();
					break;
				}
			}
			if (Object.keys(validatedSU).length === 0) {
				var vMsg = "No label found for this GR";
				util.showErrorDialog("information", vMsg);
				util.handleScanStatus(oControl, "Error");
				that.handleFocus(that, oControl);
			}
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
		// onValidateBinBtn: function () {
		// 	var that = this;
		// 	var bin = this.byId("BinSrcfield").getValue();
		// 	var model = this.getView().getModel("listModel").getData();
		// 	// 				var item = model.filter(obj => obj.selectedListItem.Bin == bin);
		// 	var oControl = this.byId("BinSrcfield");
		// 	var oNextControl = this.getView().byId("Srcfield");
		// 	if (model.selectedListItem.Bin == bin) {
		// 		this.Flag = true;
		// 		util.handleScanStatus(oControl, "Null", null)
		// 		var labelCountTxt = this.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
		// 		var labelCountTxtArr = labelCountTxt.split("/");
		// 		if (labelCountTxtArr[0] == labelCountTxtArr[1]) {
		// 			var model = that.getView().getModel("SUModel").getData();
		// 			var item = model.filter(o => o.SU == this.getView().byId("Srcfield").getValue());
		// 			var model2 = this.getView().getModel("listModel").getData().selectedListItem.items;
		// 			for (var i in model2) {
		// 				var ind = item.length - 1;
		// 				if (model2[i].SU == item[ind].SU) {
		// 					model2[i].AvaiQty = Number(model2[i].AvaiQty) - Number(item[ind].UserQnty);
		// 					this.getView().getModel("listModel").refresh();
		// 				}
		// 			}

		// 			this.byId("btnSave").setEnabled(true);

		// 			util.handleScanStatus(oControl, "Success", null);
		// 			// util.handleScanStatus(oNextControl, "Scan", oNextControl);
		// 			// this.getView().byId("Srcfield").setValue("");
		// 			// this.getView().byId("BinSrcfield").setValue("");
		// 			// this.getView().byId("Srcfield").setEnabled(true);
		// 			this.getView().byId("BinSrcfield").setEnabled(false);
		// 			this.getView().byId("BinBtn").setEnabled(false);

		// 			// this.handleFocus(this, oNextControl)
		// 		} else {
		// 			var model = that.getView().getModel("SUModel").getData();
		// 			var item = model.filter(o => o.SU == this.getView().byId("Srcfield").getValue());
		// 			var model2 = this.getView().getModel("listModel").getData().selectedListItem.items;
		// 			for (var i in model2) {
		// 				if (item.length > 1) {
		// 					var ind = item.length - 1;

		// 					if (model2[i].SU == item[ind].SU) {
		// 						model2[i].AvaiQty = Number(model2[i].AvaiQty) - Number(item[ind].UserQnty);
		// 						this.getView().getModel("listModel").refresh();
		// 					}
		// 				} else {
		// 					if (model2[i].SU == item[0].SU) {
		// 						model2[i].AvaiQty = Number(model2[i].AvaiQty) - Number(item[0].UserQnty);
		// 						this.getView().getModel("listModel").refresh();
		// 					}
		// 				}
		// 			}
		// 			sap.m.MessageBox.information("SU# " + this.getView().byId("Srcfield").getValue() + "\n Quantity : " + item[0].UserQnty +
		// 				"\n Storage Bin: " + this.getView().byId("BinSrcfield").getValue(), {
		// 					actions: [sap.m.MessageBox.Action.CLOSE],
		// 				});

		// 			util.handleScanStatus(oControl, "Null", null);
		// 			util.handleScanStatus(oNextControl, "Scan", oNextControl);
		// 			this.getView().byId("Srcfield").setValue("");
		// 			this.getView().byId("BinSrcfield").setValue("");
		// 			this.getView().byId("Srcfield").setEnabled(true);
		// 			this.getView().byId("BinSrcfield").setEnabled(false);
		// 			this.getView().byId("BinBtn").setEnabled(false);
		// 			this.handleFocus(this, oNextControl);
		// 		}

		// 	} else {
		// 		sap.m.MessageBox.error(bin + " Bin does not exist");
		// 		util.handleScanStatus(oControl, "Error", null);
		// 		util.setBorderColor(oControl, "Error");

		// 	}
		// },
		onClearPress: function () {
			this.stopBtnFlag = false;
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				validatedSUArr: []
			}), "detailModel");
			if (Object.keys(this.getView().getModel('listModel').getData()['selectedListItem']).length) {
				var totalQty = this.getView().getModel('listModel').getData()['selectedListItem']['QuantityInBaseUnit'];
				this.getView().getModel("SUTOSetModel").getData().SUTOSetCount = '0/' + totalQty;
				var data = JSON.parse(this.SUData);
				this.getView().getModel("SUTOSetModel").getData().SUTOSetModel = data;
				this.getView().getModel("SUTOSetModel").refresh();
			}
			// this.getView().setModel(new sap.ui.model.json.JSONModel({
			// 	items: ""
			// }), "binModel");
			this.getView().byId("btnSave").setEnabled(false);
			var first = 0;
			var formElements = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].getFormContainers()[0].getFormElements();
			for (var i = 0; i < formElements.length; i++) {
				if (formElements[i].getFields()[0].getItems()[1].getCustomData().length !== 0) {
					if (first === 0) {
						formElements[i].getFields()[0].getItems()[1].setEnabled(true);
						formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(false);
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
			// debugger;
		},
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
						new sap.ui.model.Filter("GR_GRItem", sap.ui.model.FilterOperator.Contains, searchObject)
					]
				}));
			}
		},
		onSave: function () {
			// var arr = [];
			// var TO = "";
			// var model = this.getView().getModel("SUModel").getData();
			// for (var i in model) {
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
			var model = this.getOwnerComponent().getModel("SupplierModel").getData().supReturn;
			var GRItem = this.getView().getModel("listModel").getData().selectedListItem.GR_GRItem;
			for (var i in model) {
				if (model[i].GR_GRItem === GRItem) {
					model[i].Flag = false;
				}
			}
			this.getOwnerComponent().getModel("SupplierModel").refresh();
			sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
			var that = this;
			sap.m.MessageBox.success("TO " + sap.ui.getCore().TO + " confirmed successfully", {
				actions: [sap.m.MessageBox.Action.CLOSE],
				onClose: function (oAction) {
					if (oAction == "CLOSE") {
						that.getView().byId("sampleicontab").setSelectedKey("GR_List");
						that.getView().byId("btnScan").setVisible(false);
						that.getView().byId("btnclr").setVisible(false);
						that.getView().byId("btnSave").setVisible(false);
						that.onClearPress();
						that.getList(true);
						that.handleResetFilter();

					}
				}
			});

		},
		onLogout: function () {
			// if (window.plugins.intentShim) {
			// 	window.plugins.intentShim.unregisterBroadcastReceiver();
			// }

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

					}
				}
			}); // util.onLogout();
		},
		handleBarcodeScan: function () {
			var that = this;
			try {
				cordova.plugins.barcodeScanner.scan(function (result) {
					//obj.text ,obj.cancelled
					if (result.text !== "" && !result.cancelled) {
						that.setScannedValue(result.text);
					}
				});
			} catch (error) {
				MessageBox.error("Something went wrong while scanning", {
					details: error
				});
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
									this.setScannedValue(oResult);
								}
							}.bind(this));
					}
				}
			} catch (e) {
				console.log(e);
			}
		},

		setScannedValue: function (result) {
				if (this.byId("Srcfield").getEnabled() == true) {
					this.byId("Srcfield").setValue(result);
					this.byId("Srcfield").fireSearch({
						query: result
					});

					return;
				}
				if (this.byId("BinSrcfield").getEnabled() == true) {
					this.byId("BinSrcfield").setValue(result);
					this.byId("BinSrcfield").fireSearch({
						query: result
					});
					return;
				}

			}
			/**
			 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
			 * (NOT before the first rendering! onInit() is used for that one!).
			 * @memberOf com.timad.internalwms.view.supplierReturn
			 */
			//	onBeforeRendering: function() {
			//
			//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.timad.internalwms.view.supplierReturn
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.timad.internalwms.view.supplierReturn
		 */
		//	onExit: function() {
		//
		//	}

	});

});