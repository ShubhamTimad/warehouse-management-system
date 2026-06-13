/*global datawedge:true*/
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	'sap/ui/core/Fragment',
	"com/timad/internalwms/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox",
	"sap/m/Dialog",
	"sap/m/Text",
	"sap/m/Button",
	"sap/m/Input",
	"sap/ui/model/json/JSONModel"
], function (Controller, Fragment, util, InstanceManager, MessageBox, Dialog, Text, Button, Input,JSONModel) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.plantToPlant", {

		onInit: function () {
			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.Flag = false;
			this.getOwnerComponent().getRouter().getRoute("plantToPlant").attachPatternMatched(this.onRouteMatch, this);
			this.getView().addEventDelegate({
				onAfterShow: function () {
					sap.that = this;
				}.bind(this),
				onBeforeHide: function (oEvent) {
					this.onClearPress();
				}.bind(this)
			});
		},
		onNavBack: function (oEvent) {
			util.navBack();
		},
		//@@patternMatch
		onRouteMatch: function (oEvent) {
				if (this.getView().byId("sampleicontab").getSelectedKey() === "STOListKey") {
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScan").setVisible(false);

			}
			
			this.getView().byId("plantToPlant").getCustomHeader().getContentLeft()[0].setEnabled(true);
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
			this.getView().byId("sampleicontab").setSelectedKey("STOListKey");
			this.getView().byId("btnScan").setVisible(false);
			this.getView().byId("btnclr").setVisible(false);
			this.getView().byId("btnSave").setVisible(false);
			this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				inputVal: []
			}), "inputVal");
			this.getView().byId("sampleicontab").setSelectedKey("STOListKey");
			this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			this.getList();
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
			this.getView().byId("btnScan").setVisible(false);
			util.handleScrollPage(this, "plantToPlant", 0);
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
						new sap.ui.model.Filter("STOPONo", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("STO_STOItem", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("MaterialDesc", sap.ui.model.FilterOperator.Contains, searchObject),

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
					if (keyArr[i] === 'MaterialAndDesc' ) {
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

		//@@handle cancel event of view setting dlg
		handleCancel: function () {
			this.viewSettingDlg();
		},
		//@@to get list of GR
			getList: function (flag) {
			var oModel = this.getOwnerComponent().getModel("plantToPlant");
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
			// 		if (oModel.getData().plantToPlant[i].Flag == "true") {

			// 			oModel.getData().plantToPlant[i].PostingDate = todayDate;
			// 		} else {
			// 			oModel.getData().plantToPlant[i].PostingDate = "";

			// 		}
			// 	}
			// 	this.getOwnerComponent().getModel("plantToPlant").refresh();
			// }
			if (todayDate.split(".")[0] == date.getDate()) {
				for (var i = 0; i < 2; i++) {
					if (oModel.getData().plantToPlant[i].Flag == "true") {
						oModel.getData().plantToPlant[i].PostingDate = todayDate;
					} else {
						oModel.getData().plantToPlant[i].PostingDate = "";

					}
				}
				this.getOwnerComponent().getModel("plantToPlant").refresh();
			}
			var oResponse = oModel.getData().plantToPlant.filter(function (item) {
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
			// var ReservationItemsSet = oModel.getData().plantToPlant;

			// var filteredd = ReservationItemsSet.filter(function (item) {
			// 	return item.PostingDate === todayDate;
			// });

			// listModel.getData()["items"] = filteredd;
			// listModel.refresh();
			// listModel.setSizeLimit(filteredd.length);
			// this.viewSettingDlg();

		},
		// getList: function (refreshFlag) {
		// 	var oModel = this.getOwnerComponent().getModel("");
		// 	var listModel = this.getView().getModel('listModel');
		// 	var todayDate = util.formatDateS(new Date());
		// 	if (this.searchDateObj["selectedDate"]) {
		// 		todayDate = util.formatDateS(new Date(this.searchDateObj["selectedDate"]));
		// 	}
		// 	var userId = this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid;
		// 	var oDialog = util.showLoader();
		// 	oDialog.open();
		// 	oModel.read("/STOItemSet", {
		// 		filters: [new sap.ui.model.Filter("UserID", "EQ", userId),
		// 			new sap.ui.model.Filter("CreatedOn", "EQ", todayDate)
		// 		],
		// 		success: function (oResponse) {
		// 			oDialog.close();
		// 			//if(oResponse.results.length>0){
		// 			var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
		// 				pattern: "dd.MM.yyyy"
		// 			});
		// 			var resArr = [];
		// 			var map = {};
		// 			listModel.getData()["totalData"] = oResponse.results;
		// 			oResponse.results.forEach(function (obj) {
		// 				var mergedVal = obj.STOPONo + "-" + obj.STOPOItem;
		// 				if (!map.hasOwnProperty(mergedVal)) {
		// 					map[mergedVal] = obj;
		// 					var formatedDate = dtFormat1.format(obj.CreatedOn);
		// 					obj["PostingDate"] = formatedDate;
		// 					obj["STO_STOItem"] = obj.STOPONo + "/" + obj.STOPOItem;
		// 					resArr.push(obj);
		// 				}
		// 			});
		// 			listModel.getData()["items"] = resArr;
		// 			listModel.refresh();
		// 			var obj1 = {};
		// 			oResponse.results.forEach(function (obj) {
		// 				if (!obj1.hasOwnProperty(obj.STOPONo)) {
		// 					obj1[obj.STOPONo] = [];
		// 				}
		// 				obj1[obj.STOPONo].push(obj);
		// 			});

		// 			listModel.getData()["validSU"] = obj1;
		// 			listModel.refresh();
		// 			listModel.setSizeLimit(resArr.length);
		// 			if (refreshFlag) {
		// 				this.onClearPress();
		// 				this.handleSUValFunc();
		// 			} else {
		// 				this.viewSettingDlg();
		// 			}
		// 		}.bind(this),
		// 		error: function (err) {
		// 			oDialog.close();
		// 			var oErrMsg = null;
		// 			if ([500, 503, 502].indexOf(Number(err.statusCode)) !== -1) {
		// 				oErrMsg = err.message;
		// 			}
		// 			if (Number(err.statusCode) === 403) {
		// 				oErrMsg = err.responseText;
		// 			}
		// 			if (err.responseText && !oErrMsg) {
		// 				oErrMsg = JSON.parse(err.responseText).error.message.value;
		// 			}
		// 			// 	util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
		// 			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 				navigator.vibrate([200, 100, 200]);
		// 			}
		// 		}.bind(this)
		// 	});
		// },
		//@@inputLiveChange
		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},
		//@@toSetValidBinData2Model
		bindBin: function (oEvent) {
			var that = this;
			if (oEvent.getParameters().query.trim()) {
				var validatedSUArr = this.getView().getModel('detailModel').getData().validatedSUArr;
				//validatedSUArr[validatedSUArr.length - 1].ScanBin = oResponse[0].StoBin;
				var toBin = oEvent.getParameters().query.trim();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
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
							var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
								4].getFields()[0].getItems()[1];
							oNextControl.setValue('');
							util.handleScanStatus(oControl, "Success", oNextControl);
							this.handleFocus(this, oNextControl);

						}
					} else {
						var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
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
		onValidateSUBtn: function (oEvent) {
			//	var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements();
			var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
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

		// onValidateData: function (oEvent) {
		// 	var that = this;
		// 	if (oEvent.getParameters().query.trim()) {
		// 		var oDialog = util.showLoader();
		// 		var oControl = oEvent.getSource().getParent().getItems()[1];
		// 		var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
		// 		if (oControl.getCustomData()[2]) {
		// 			oDialog.open();
		// 			var url, filters = [];
		// 			if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
		// 				var SUTOSetModel = this.getView().getModel("SUTOSetModel");
		// 				var SUToArr = SUTOSetModel.getData().SUTOSetModel;
		// 				var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
		// 				var atemp = stemp.split(",");
		// 				for (var i = 0; i < atemp.length; i++) {
		// 					if (i === 0) {
		// 						filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue().trim()));
		// 					} else {
		// 						switch (atemp[i]) {
		// 						case "Material":
		// 							filters.push(
		// 								new sap.ui.model.Filter(
		// 									atemp[i], "EQ", this.getView().getModel('listModel').getData().selectedListItem.Material
		// 								));
		// 							break;
		// 						case "WhNo":
		// 							filters.push(
		// 								new sap.ui.model.Filter(
		// 									atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0].warehouse
		// 								));
		// 							break;
		// 						case "Plant":
		// 							filters.push(
		// 								new sap.ui.model.Filter(
		// 									atemp[i], "EQ", this.getOwnerComponent().getModel('UserDefaultModel').getData().items[0].plant
		// 								));
		// 							break;
		// 						}
		// 					}
		// 				}
		// 			}
		// 			url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
		// 			util.readData.call(this, {
		// 				url: url,
		// 				filters: filters,
		// 				success: function (oResponse) {
		// 					oDialog.close();
		// 					if (oResponse.results.length > 0) {
		// 						oControl.setEnabled(false);
		// 						oButton.setEnabled(false);
		// 						util.setBorderColor(oControl, "None");
		// 						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {

		// 							this.bindBin(oResponse.results);
		// 						}

		// 						if (oControl.getCustomData()[1].getValue() === "Save") {
		// 							var labelCountTxt = this.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
		// 							this.labelCountTxtArr = labelCountTxt.split("/");
		// 							if (Number(this.labelCountTxtArr[0]) === Number(this.labelCountTxtArr[1])) {
		// 								util.handleScanStatus(oControl, "Success", null);
		// 								this.getView().byId("btnSave").setEnabled(true);
		// 							} else {
		// 								var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
		// 									4].getFields()[0].getItems()[1];
		// 								oNextControl.setValue('');
		// 								util.handleScanStatus(oControl, "Success", oNextControl);
		// 								this.handleFocus(this, oNextControl);

		// 							}
		// 						} else {
		// 							var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
		// 								oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
		// 							util.handleScanStatus(oControl, "Success", oNextControl);
		// 							this.handleFocus(this, oNextControl);
		// 						}

		// 						var title = "Information";
		// 						var bin = oControl.getValue();
		// 						var sText = " SU# " + that.CurrentSU.SUNo + "\n Quantity: " + that.CurrentSU.usedStock + "\n Storage Bin: " + bin;
		// 						util.showErrorDialog("information", sText, null, function () {
		// 							if (Number(this.labelCountTxtArr[0]) !== Number(this.labelCountTxtArr[1])) {
		// 								util.handleScanStatus(oControl, "Null");
		// 								oControl.setValue("");
		// 							}
		// 						}.bind(this), null, title);
		// 					} else {
		// 						util.handleScanStatus(oControl, "Error", null);
		// 						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 							navigator.vibrate([200, 100, 200]);
		// 						}
		// 						var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
		// 						var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " does not exist";
		// 						util.showErrorDialog("error", sText, null, null, null, title);
		// 						util.setBorderColor(oControl, "Error");
		// 					}
		// 				}.bind(this),
		// 				error: function (err) {
		// 					oDialog.close();
		// 					var oErrMsg = null,
		// 						jsonErr = false;
		// 					if ([500, 503, 502, 504].indexOf(Number(err.statusCode)) !== -1) {
		// 						try {
		// 							if (JSON.parse(err.responseText)) {
		// 								jsonErr = true;
		// 							}
		// 						} catch (e) {}
		// 						try {
		// 							if ($.parseXML(err.responseText)) {
		// 								oErrMsg = $.parseXML(err.responseText).children[0].children[1].innerHTML;
		// 							}
		// 						} catch (e) {}
		// 					}
		// 					if (Number(err.statusCode) === 403) {
		// 						oErrMsg = err.responseText;
		// 					}
		// 					if (err.responseText && jsonErr) {
		// 						oErrMsg = JSON.parse(err.responseText).error.message.value;
		// 					}
		// 					util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
		// 					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 						navigator.vibrate([200, 100, 200]);
		// 					}
		// 				}
		// 			});
		// 		} else {
		// 			if (oControl.getCustomData()[1].getValue() === "Save") {
		// 				util.handleScanStatus(oControl, "Success", null);
		// 				this.getView().byId("btnSave").setEnabled(true);
		// 			} else {
		// 				this.validateSU(oControl, oButton);
		// 			}
		// 		}
		// 	} else {
		// 		oEvent.getSource().getParent().getItems()[1].setValue("");
		// 		oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
		// 		oEvent.getSource().getParent().getItems()[2].setEnabled(false);
		// 	}
		// },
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
								SUToArr[i]["ActualQtyDeltoSKU"] = (SUToArr[i]["usedStock"]).toString();
								SUTOSetModel.refresh();
								that.CurrentSU = SUToArr[i];
								validatedSUArr.push(SUToArr[i]);
								oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[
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
			var oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			this.getView().getModel('listModel').getData()['selectedListItem'] = oListItem;
			this.getView().getModel('listModel').refresh();
			this.handleSUValFunc();
			// this.getView().byId("btnScan").setVisible(true);
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
			this.getView().byId("binInfoBtn").setVisible(true);
				this.getView().byId("btnScan").setVisible(true);
			this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			//	var titleText = this.oResourceModel.getText("plantToPlant_return");
			//	icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			util.handleScrollPage(this, "plantToPlant", 1);
			util.onNextIconTab(this, icontab);
		},
		//@@handleIconTabSelection

		handleSUValFunc: function () {
			var temp = this.getView().getModel('listModel').getData().validSU;
			var validSUobj = temp,
				selectedGR = this.getView().getModel('listModel').getData().selectedListItem["STOPONo"],
				selectedGRItem = this.getView().getModel('listModel').getData().selectedListItem["STOPOItem"];
			for (var key in validSUobj) {
				if (key === selectedGR) {
					var tempArr = [];
					validSUobj[key].forEach(function (item) {
						if (item.STOPOItem === selectedGRItem) {
							tempArr.push(item);
						}
					});
					var temp1 = tempArr;
					this.SUData = JSON.stringify(temp1);
					var totalQty = this.getView().getModel('listModel').getData()['selectedListItem']['DeliveryQty'];
					this.getView().setModel(new sap.ui.model.json.JSONModel({
						SUTOSetModel: tempArr,
						SUTOSetCount: '0/' + totalQty,
					}), "SUTOSetModel");
					this.getView().getModel('SUTOSetModel').setSizeLimit(tempArr.length);
				}
			}
		},

		onSelectIconTab: function (oEvent) {
			var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnScan").setVisible(true);
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				//	titleText = this.oResourceModel.getText("plantToPlant_return");
				//	oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				this.getView().byId("btnScan").setVisible(false);
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				//	titleText = this.oResourceModel.getText("plantToPlant_IconTabOne");
				//	oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},
		//@@toClearAllValuesFromPutAwayScreen
		onClearPress: function () {
			this.stopBtnFlag = false;
				if (this.getView().byId("sampleicontab").getSelectedKey() === "STOListKey") {
				this.getView().byId("binInfoBtn").setVisible(false);
				this.getView().byId("btnScan").setVisible(false);

			}
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				validatedSUArr: []
			}), "detailModel");
			if (Object.keys(this.getView().getModel('listModel').getData()['selectedListItem']).length) {
				var totalQty = this.getView().getModel('listModel').getData()['selectedListItem']['DeliveryQty'];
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
			var formElements = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements();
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
		},
		//@@postingData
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
			var model = this.getOwnerComponent().getModel("plantToPlant").getData().plantToPlant;
			var GRItem = this.getView().getModel("listModel").getData().selectedListItem.GR_GRItem;
			for (var i in model) {
				if (model[i].GR_GRItem === GRItem) {
					model[i].Flag = false;
				}
			}
			this.getOwnerComponent().getModel("plantToPlant").refresh();
			sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
			sap.ui.getCore().MatDoc=Number(sap.ui.getCore().MatDoc)+1;
			var that = this;
				var vmsg =   sap.ui.getCore().TO +" "+ "To has been created "+"\n"+ sap.ui.getCore().MatDoc+" "+"MatDoc has been created ";

			sap.m.MessageBox.success(vmsg, {
				actions: [sap.m.MessageBox.Action.CLOSE],
				onClose: function (oAction) {
					if (oAction == "CLOSE") {
						that.getView().byId("sampleicontab").setSelectedKey("STOListKey");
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

// 		onSave: function () {
// 			var that = this;
// 			var errorMaintainFlag = true;
// 			var validatedSUArr = that.getView().getModel('detailModel').getData().validatedSUArr;
// 			//var scanedBin = that.getView().getModel("binModel").getData().items[0].StoBin;
// 			var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
// 				pattern: "yyyy-MM-ddTHH:mm:ss"
// 			});
// 			var oTempPostObj = {},
// 				oUrl = {};
// 			oUrl.normal = [];
// 			oTempPostObj.normal = [];
// 			for (var i = 0; i < validatedSUArr.length; i++) {
// 				oUrl.normal.push("/STOItemSet(DeliveryDoc='" + validatedSUArr[i].DeliveryDoc + "',DeliveryItem='" + validatedSUArr[i].DeliveryItem +
// 					"')");
// 				oTempPostObj.normal.push({
// 					// "AvailableStock": validatedSUArr[i].SUAvailableStock,
// 					// "Batch": validatedSUArr[i].SUBatch,
// 					// "CreatedOn": dtFormat.format(new Date(validatedSUArr[i].CreationDate)),
// 					// "DestActualQty": validatedSUArr[i].DestActualQty,
// 					// "DestinationSU": validatedSUArr[i].SUNo,
// 					// "DestStorageBin": validatedSUArr[i].SUStorageBin,
// 					// "DestStorageSection": "",
// 					// "DestStorageType": validatedSUArr[i].SUStorageType,
// 					// "GRNo": validatedSUArr[i].MaterialDocument,
// 					// "MatDesc": validatedSUArr[i].MaterialDesc,
// 					// "material": validatedSUArr[i].Material,
// 					// "MovType": validatedSUArr[i].GoodsMovementType,
// 					// "plant": validatedSUArr[i].Plant,
// 					// "Qty": validatedSUArr[i].SUTotalQty,
// 					// "QtyUnit": validatedSUArr[i].SUUoM,
// 					// "ScanBin": validatedSUArr[i].ScanBin,
// 					// "SourceBin": validatedSUArr[i].SUStorageBin,
// 					// "SourceType": "",
// 					// "StrLoc": validatedSUArr[i].SUStorageLocation,
// 					// "TOItem": validatedSUArr[i].GRToItem,
// 					// "TONo": validatedSUArr[i].GRToNum,
// 					// "WhsNo": validatedSUArr[i].WhsNo

// 					"ActualQtyDeltoSKU": validatedSUArr[i].ActualQtyDeltoSKU,
// 					"Batch": validatedSUArr[i].Batch,
// 					"BatchMgtInd": validatedSUArr[i].BatchMgtInd,
// 					"BatchMgtReqInd": validatedSUArr[i].BatchMgtReqInd,
// 					"BatchSplitAllow": validatedSUArr[i].BatchSplitAllow,
// 					"BillingBlock": validatedSUArr[i].BillingBlock,
// 					"CreatedOn": dtFormat.format(new Date(validatedSUArr[i].CreatedOn)),
// 					"CustomerMaterialNo": validatedSUArr[i].CustomerMaterialNo,
// 					"DeliveryDate": validatedSUArr[i].DeliveryDate,
// 					"DeliveryDoc": validatedSUArr[i].DeliveryDoc,
// 					"DeliveryDocAndItems": validatedSUArr[i].DeliveryDocAndItems,
// 					"DeliveryItem": validatedSUArr[i].DeliveryItem,
// 					"DeliveryItemCat": validatedSUArr[i].DeliveryItemCat,
// 					"DeliveryQty": validatedSUArr[i].DeliveryQty,
// 					"DeliveryType": validatedSUArr[i].DeliveryType,
// 					"IMMovementType": validatedSUArr[i].IMMovementType,
// 					"InvActiveInd": validatedSUArr[i].InvActiveInd,
// 					"ItemType": validatedSUArr[i].ItemType,
// 					"Material": validatedSUArr[i].Material,
// 					"MaterialAndDesc": validatedSUArr[i].MaterialAndDesc,
// 					"MaterialDesc": validatedSUArr[i].MaterialDesc,
// 					"MaterialGroup": validatedSUArr[i].MaterialGroup,
// 					"MaterialName": validatedSUArr[i].MaterialName,
// 					"MaterialStaggingDate": dtFormat.format(new Date(validatedSUArr[i].MaterialStaggingDate)),
// 					"MaterialType": validatedSUArr[i].MaterialType,
// 					"MaterilEnterd": validatedSUArr[i].MaterilEnterd,
// 					"OriginatingDoc": validatedSUArr[i].OriginatingDoc,
// 					"OriginatingItem": validatedSUArr[i].OriginatingItem,
// 					"PickingPutaway": validatedSUArr[i].PickingPutaway,
// 					"PlanningType": validatedSUArr[i].PlanningType,
// 					"Plant": validatedSUArr[i].Plant,
// 					"PrecedingDoc": validatedSUArr[i].PrecedingDoc,
// 					"ProductHirarchy": validatedSUArr[i].ProductHirarchy,
// 					"RequirementType": validatedSUArr[i].RequirementType,
// 					"ReturnMsg": validatedSUArr[i].ReturnMsg,
// 					"SDDocCat": validatedSUArr[i].SDDocCat,
// 					"SOItemText": validatedSUArr[i].SOItemText,
// 					"STOPOItem": validatedSUArr[i].STOPOItem,
// 					"STOPONo": validatedSUArr[i].STOPONo,
// 					"SUAvailableStock": validatedSUArr[i].SUAvailableStock,
// 					"SUBatch": validatedSUArr[i].SUBatch,
// 					"SUGrItem": validatedSUArr[i].SUGrItem,
// 					"SUGrNo": validatedSUArr[i].SUGrNo,
// 					"SUNo": validatedSUArr[i].SUNo,
// 					"SUOpenTransQty": validatedSUArr[i].SUOpenTransQty,
// 					"SUQtyRemove": validatedSUArr[i].SUQtyRemove,
// 					"SURequirementNo": validatedSUArr[i].SURequirementNo,
// 					"SURequirementType": validatedSUArr[i].SURequirementType,
// 					"SUSSInd": validatedSUArr[i].SUSSInd,
// 					"SUSplStockNo": validatedSUArr[i].SUSplStockNo,
// 					"SUStockCat": validatedSUArr[i].SUStockCat,
// 					"SUStockPutaway": validatedSUArr[i].SUStockPutaway,
// 					"SUStorageBin": validatedSUArr[i].SUStorageBin,
// 					"SUStorageLocation": validatedSUArr[i].SUStorageLocation,
// 					"SUStorageType": validatedSUArr[i].SUStorageType,
// 					"SUStorageUnitType": validatedSUArr[i].SUStorageUnitType,
// 					"SUTotalQty": validatedSUArr[i].SUTotalQty,
// 					"SUUoM": validatedSUArr[i].SUUoM,
// 					"SalesUnit": validatedSUArr[i].SalesUnit,
// 					"ScanSUNo": validatedSUArr[i].ScanSUNo,
// 					"StockRemoveInd": validatedSUArr[i].StockRemoveInd,
// 					"StorageBin": validatedSUArr[i].StorageBin,
// 					"StorageLocation": validatedSUArr[i].StorageLocation,
// 					"StorageType": validatedSUArr[i].StorageType,
// 					"SupplierBatch": validatedSUArr[i].SupplierBatch,
// 					"ToNum": validatedSUArr[i].ToNum,
// 					"UoM": validatedSUArr[i].UoM,
// 					"UpdateIndflow": validatedSUArr[i].UpdateIndflow,
// 					"UserID": validatedSUArr[i].UserID,
// 					"ValType": validatedSUArr[i].ValType,
// 					"WMActivityStatus": validatedSUArr[i].WMActivityStatus,
// 					"WMMovementType": validatedSUArr[i].WMMovementType,
// 					"WhsNo": validatedSUArr[i].WhsNo,
// 					"WhsStorageBin": validatedSUArr[i].WhsStorageBin

// 				});
// 			}
// 			that.getView().setModel(new sap.ui.model.json.JSONModel({
// 				url: oUrl,
// 				postObj: oTempPostObj
// 			}), "putPayloadModel");
// 			var oDialog = util.showLoader();
// 			oDialog.open();
// 			util.postData.call(that, {
// 				url: oUrl,
// 				payload: oTempPostObj,
// 				success: function (oResponse) {
// 					oDialog.close();
// 					if (!oResponse) {
// 						return;
// 					} else if (oResponse.__batchResponses[0]["__changeResponses"]) {
// 						if (oResponse.__batchResponses[0]["__changeResponses"][0]["statusCode"] === "204") {
// 							that.toGetPutResult();
// 						}
// 					}
// 				}.bind(that),
// 				error: function (err) {
// 					oDialog.close();
// 					if (errorMaintainFlag) {
// 						errorMaintainFlag = false;
// 						var oErrMsg = null,
// 							jsonErr = false;
// 						if ([500, 503, 502, 504].indexOf(Number(err.statusCode)) !== -1) {
// 							try {
// 								if (JSON.parse(err.responseText)) {
// 									jsonErr = true;
// 								}
// 							} catch (e) {}
// 							try {
// 								if ($.parseXML(err.responseText)) {
// 									oErrMsg = $.parseXML(err.responseText).children[0].children[1].innerHTML;
// 								}
// 							} catch (e) {}
// 						}
// 						if (Number(err.statusCode) === 403) {
// 							oErrMsg = err.responseText;
// 						}
// 						if (err.responseText && jsonErr) {
// 							oErrMsg = JSON.parse(err.responseText).error.message.value;
// 						}
// 						util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
// 						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
// 							navigator.vibrate([200, 100, 200]);
// 						}
// 					}
// 				}.bind(that)
// 			}, "PUT");
// 		},
		toGetPutResult: function () {
			var sUrl = this.getView().getModel("putPayloadModel").getData().postObj.normal;
			var filters = [];
			// sUrl.forEach(function (obj) {
			var tempArr = [];
			tempArr.push(new sap.ui.model.Filter("WhsNO", "EQ", sUrl[0].WhsNo));
			tempArr.push(new sap.ui.model.Filter("MaterialDoc", "EQ", sUrl[0].GRNo));
			filters.push(tempArr);
			//});
			// this.resultMsg = "";
			// this.arrLen = filters.length;
			// this.tempCount = 0;
			var oDialog = util.showLoader();
			oDialog.open();
			util.readData.call(this, {
				url: "/SupRetunRespSet",
				filters: filters[0],
				success: function (oResponse) {
					oDialog.close();
					//var resultMsg = oResponse.results[0]["ReturnToNum"];
					// 					var tempSep = ",";
					// 					resultMsg = resultMsg.concat(tempSep); 
					// 					this.resultMsg = this.resultMsg.concat(resultMsg);
					// 					this.tempCount += 1;
					//					if (this.tempCount === this.arrLen) {
					//						this.resultMsg = this.resultMsg.slice(0, this.resultMsg.length - 1);
					util.showErrorDialog("success", "TO " + oResponse.results[0].TONo + " confirmed successfully", null, function () {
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
					//		}
				}.bind(this),
				error: function (err) {
					oDialog.close();
					var oErrMsg = null,
						jsonErr = false;
					if ([500, 503, 502, 504].indexOf(Number(err.statusCode)) !== -1) {
						try {
							if (JSON.parse(err.responseText)) {
								jsonErr = true;
							}
						} catch (e) {}
						try {
							if ($.parseXML(err.responseText)) {
								oErrMsg = $.parseXML(err.responseText).children[0].children[1].innerHTML;
							}
						} catch (e) {}
					}
					if (Number(err.statusCode) === 403) {
						oErrMsg = err.responseText;
					}
					if (err.responseText && jsonErr) {
						oErrMsg = JSON.parse(err.responseText).error.message.value;
					}
					util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						navigator.vibrate([200, 100, 200]);
					}
				}.bind(this)
			});

			// var sUrl = this.getView().getModel("putPayloadModel").getData().postObj.normal;
			// var filters = [];
			// sUrl.forEach(function (obj) {
			// 	var tempArr = [];
			// 	tempArr.push(new sap.ui.model.Filter("MovType", "EQ", '101'));
			// 	tempArr.push(new sap.ui.model.Filter("DestinationSU", "EQ", obj.DestinationSU));
			// 	filters.push(tempArr);
			// });
			// this.resultMsg = "";
			// this.arrLen = filters.length;
			// this.tempCount = 0;
			// var oDialog = util.showLoader();
			// oDialog.open();
			// util.batchReadData.call(this, {
			// 	url: "/SUTOSet",
			// 	filters: filters,
			// 	success: function (oResponse) {
			// 		if (Object.keys(oResponse).length === 0) {
			// 			oDialog.close();
			// 			return;
			// 		} else {
			// 			var resultMsg = oResponse.results[0]["ReturnToNum"];
			// 			var tempSep = ",";
			// 			resultMsg = resultMsg.concat(tempSep);
			// 			this.resultMsg = this.resultMsg.concat(resultMsg);
			// 			this.tempCount += 1;
			// 			if (this.tempCount === this.arrLen) {
			// 				this.resultMsg = this.resultMsg.slice(0, this.resultMsg.length - 1);
			// 				util.showErrorDialog("success", "TO " + this.resultMsg + " confirmed successfully", null, function () {
			// 					var SUCount = this.getView().getModel("SUTOSetModel").getData().SUTOSetCount;
			// 					var labelCount = SUCount.split("/");
			// 					if (labelCount[0] === labelCount[1]) {
			// 						var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
			// 							0].getFields()[0].getItems()[0];
			// 						searchFieldCntrl.setValue("");
			// 						searchFieldCntrl.fireLiveChange();
			// 						this.getView().byId("sampleicontab").getParent().getCustomHeader().getContentLeft()[0].firePress();
			// 						this.getList();
			// 					} else {
			// 						this.getList(true);
			// 					}
			// 				}.bind(this), null, "Success");
			// 			}
			// 		}
			// 	}.bind(this),
			// 	error: function (err) {
			// 		oDialog.close();
			// 		var oErrMsg = null,
			// 			jsonErr = false;
			// 		if ([500, 503, 502, 504].indexOf(Number(err.statusCode)) !== -1) {
			// 			try {
			// 				if (JSON.parse(err.responseText)) {
			// 					jsonErr = true;
			// 				}
			// 			} catch (e) {}
			// 			try {
			// 				if ($.parseXML(err.responseText)) {
			// 					oErrMsg = $.parseXML(err.responseText).children[0].children[1].innerHTML;
			// 				}
			// 			} catch (e) {}
			// 		}
			// 		if (Number(err.statusCode) === 403) {
			// 			oErrMsg = err.responseText;
			// 		}
			// 		if (err.responseText && jsonErr) {
			// 			oErrMsg = JSON.parse(err.responseText).error.message.value;
			// 		}
			// 		util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
			// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// 			navigator.vibrate([200, 100, 200]);
			// 		}
			// 	}.bind(this)
			// });
		},
		//@@toOpenFilterDialog
		// handleOpenDialog: function () {
		// 	util.handleOpenDialog(this);
		// },
				handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				Fragment.load({
					name: "com.timad.internalwms.Fragment.PlantToPlantDialog",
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
				var scanErrMsg = "Some error occured in laser scanning";
				util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
			}
		},
		handleScannedBarcode: function (result) {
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

		//@@toGetCameraScanVal
		// handleBarcodeScan: function () {
		// 	util.handleBarcodeScan(this);
		// },
		// scanerFunction: function () {
		// 	try {
		// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
		// 			if (window.plugins.intentShim) {
		// 				window.plugins.intentShim.registerBroadcastReceiver({
		// 						filterActions: [
		// 							sap.sAppId,
		// 							"com.drl.wms.DRLWMS"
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
		// 	} catch (error) {
		// 		var scanErrMsg = this.oResourceModel.getText("laserScanErr");
		// 		util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
		// 	}
		// },

		// //@@handleScanedVal
		// handleScannedBarcode: function (scannedValue) {
		// 	try {
		// 		if (sap.tapTimeout) {
		// 			clearTimeout(sap.tapTimeout);
		// 		}
		// 		sap.tapTimeout = setTimeout(sap.timer, 300000);
		// 	} catch (e) {}
		// 	//if any dialog open then close it.
		// 	InstanceManager.getOpenDialogs().forEach(function (f) {
		// 		f.close();
		// 	});
		// 	if (this.getView().byId("sampleicontab").getSelectedKey() === 'STOListKey') {
		// 		var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
		// 			0].getItems()[0];
		// 		srchField.setValue(scannedValue).fireLiveChange();
		// 		this.getView().byId("sampleicontab").getItems()[0].getContent()[1].getItems()[0].firePress();
		// 	} else {
		// 		var formEle = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].findElements();
		// 		var j;
		// 		formEle.forEach(function (obj, index) {
		// 			if (obj.getId().search("container") !== -1) {
		// 				j = index;
		// 			}
		// 		});
		// 		var sectionTab = formEle[j].getFormElements();
		// 		for (var i = 0; i < sectionTab.length; i++) {
		// 			if (sectionTab[i].getFields()[0].getItems()[0].getSrc() !== "sap-icon://dummy") {
		// 				if (sectionTab[i].getFields()[0].getItems()[1].getEnabled() && sectionTab[i].getFields()[0].getItems()[1].getCustomData()[0].getKey() ===
		// 					"Laser" && sectionTab[i].getFields()[0].getItems()[1].getCustomData()[0].getValue() === "Yes") {
		// 					sectionTab[i].getFields()[0].getItems()[1].setValue(scannedValue).fireLiveChange();
		// 					sectionTab[i].getFields()[0].getItems()[1].fireSearch({
		// 						query: scannedValue
		// 					});
		// 					break;
		// 				}
		// 			}
		// 		}
		// 	}
		// }

	});

});