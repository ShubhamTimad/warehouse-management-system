/*global datawedge:true*/
jQuery.sap.require("sap.ui.core.format.DateFormat");
sap.ui.define([
	"sap/ui/core/mvc/Controller",
	'sap/ui/core/Fragment',
	"com/timad/internalwms/utils/util",
	"sap/m/InstanceManager",
	"sap/m/MessageBox"
], function (Controller, Fragment, util, InstanceManager, MessageBox) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.physical_Inv_Doc", {
		onInit: function () {

			this.oResourceModel = this.getOwnerComponent().getModel('i18n').getResourceBundle();
			this.getOwnerComponent().getRouter().getRoute("physical_Inv_Doc").attachPatternMatched(this.onRouteMatch, this);
			//document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);
		},
		//@@patternMatch
		onRouteMatch: function (oEvent) {
			this.Flag = false;
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
				selectedListItem: "",
				allItems: ""
			}), "listModel");
			this.getView().setModel(new sap.ui.model.json.JSONModel({
				items: "",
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
			this.getView().byId("sampleicontab").setSelectedKey("phyInvDoc_List");
			this.getList();
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
		},
		//@@back btn press
		onNavBack: function (oEvent) {
			this.Flag = false;
			if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "phyInvDoc_List") {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				if (window.plugins) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.unregisterBroadcastReceiver();
					}
				}
			}
				sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu");
			} else if (oEvent.getSource().getParent().getParent().getContent()[0].getSelectedKey() === "phyInvDoc_DetailKey") {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
								// this.getView().byId("btnScan").setVisible(false);

				
				this.onClearPress();
				this.getView().byId("sampleicontab").setSelectedKey("phyInvDoc_List");
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
			var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
				0].getFields()[0].getItems()[0];
			searchFieldCntrl.setValue("");
			searchFieldCntrl.getDomRef().children[0].children[0].value = "";
		},

		onLogout: function () {
			this.Flag = false;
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
						new sap.ui.model.Filter("PhyInvRecNo", sap.ui.model.FilterOperator.Contains, searchObject),
						new sap.ui.model.Filter("StoBin", sap.ui.model.FilterOperator.Contains, searchObject)
						// new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchObject),
						// new sap.ui.model.Filter("SupplierName", sap.ui.model.FilterOperator.Contains, searchObject),
						// new sap.ui.model.Filter("MaterialName", sap.ui.model.FilterOperator.Contains, searchObject)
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

				// Sorting

				var mParams = oEve.getParameters();
				var oBinding = list.getBinding("items");
				var aSorters = [];
				var sPath = mParams.sortItem.getKey();
				var bDescending = mParams.sortDescending;
				aSorters.push(new sap.ui.model.Sorter(sPath, bDescending));
				oBinding.sort(aSorters);

				//Filter Group By
				var aFilter = [];
				var length = oEve.getParameters().filterItems.length;
				var sQuery = [];
				for (var i = 0; i < length; i++) {
					sQuery[i] = oEve.getParameters().filterItems[i].getProperty("text");
				}
				for (var i = 0; i < length; i++) {
					if (sQuery[i]) {
						aFilter.push(new sap.ui.model.Filter("PhyInvRecNo", sap.ui.model.FilterOperator.Contains, sQuery[i]));
					}
				}
				oBinding.filter(aFilter);
				// if (oEve.getParameter('filterCompoundKeys')) {
				// 	var filterKey = Object.keys(oEve.getParameter('filterCompoundKeys'))[0];
				// 	var params = oEve.getParameters();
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
				// }

				// //sort
				// if (oEve.getParameter('sortItem')) {
				// 	var sortOrderVal = oEve.getParameter('sortDescending');
				// 	var sortKey = oEve.getParameter('sortItem').getProperty('key');
				// 	list.getBinding('items').sort(new sap.ui.model.Sorter(sortKey, sortOrderVal));
				// }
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

			// var list = this.getView().byId("icontablist1Id");
			// var mParams = e.getParameters();
			// var oBinding = list.getBinding("items");
			// var aSorters = [];
			// var sPath = mParams.sortItem.getKey();
			// var bDescending = mParams.sortDescending;
			// aSorters.push(new sap.ui.model.Sorter(sPath, bDescending));
			// oBinding.sort(aSorters);
			// var sortKeyArr=["Item Code","Item Name","Item Group Name"];

			// 	filterModel.getData().sortItems.push({
			// 			name: "Inventory Record",
			// 			value: "Inventory Record"
			// 		});
			// 	var dummyArr=[];
			// 	listModel.getData().itemNames.filter(function(obj){
			// 	if(dummyArr.indexOf(obj.ItmsGrpNam)===-1){
			// 		dummyArr.push(obj.ItmsGrpNam);
			// 	} 
			// 	});
			// 	dummyArr.filter(function(obj){
			// 		filterModel.getData().filterItems.push({
			// 		name:obj
			// 		});
			// 	});
			// // var oMetaModel = this.getOwnerComponent().getModel();
			// // var itemObj = oMetaModel.oMetadata.mEntityTypes["/PhysicalInvItemSet"].property;
			// // var keyArr = itemObj.map(function (obj) {
			// // 	return obj.name;
			// // });
			// // for (var i = 1; i < keyArr.length; i++) {
			// // 	var oText = oMetaModel.getProperty("/#PhysicalInvItem/" + keyArr[i] + "/@sap:label");
			// // 	if (oText) {
			// // 		//|| keyArr[i] === 'Supplier' || keyArr[i] === 'PostingDate'
			// // 		if (keyArr[i] === 'PhyInvRecNo') {

			// // 			filterModel.getData().sortItems.push({
			// // 				name: oText,
			// // 				value: keyArr[i],
			// // 				selected: i === 1 ? true : false
			// // 			});
			// // 			// filterModel.getData().groupItems.push({
			// // 			// 	name: oText,
			// // 			// 	value: keyArr[i],
			// // 			// 	selected: false
			// // 			// });

			// // 			var aItem = listModel.getData().items.map(function (obj, ind, arr) {
			// // 				return obj[keyArr[i]];
			// // 			});
			// // 			var uniqItemArr = aItem.filter(function (value, index, sArr) {
			// // 				return sArr.indexOf(value) === index;
			// // 			});
			// // 			var dumArr = [];
			// // 			uniqItemArr.forEach(function (obj) {
			// // 				var a = {
			// // 					filKey: obj
			// // 				};
			// // 				dumArr.push(a);
			// // 			});

			// // 			filterModel.getData().filterItems.push({
			// // 				name: oText,
			// // 				key: keyArr[i],
			// // 				value: dumArr,
			// // 				datePicker: ""
			// // 			});
			// // 		}
			// // 	}
			// // }
			// filterModel.refresh();
		},
		//@@to get list of GR
		getList: function () {
			debugger;
			var oModel = this.getOwnerComponent().getModel("phyModel");
			var listModel = this.getView().getModel('listModel');
			var oDialog = util.showLoader();
			var dtFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "dd.MM.YYYY"
			});
			var todayDate = "";
			todayDate = dtFormat.format(new Date());
			if (this.searchDateObj["selectedDate"]) {
				todayDate = dtFormat.format(new Date(this.searchDateObj["selectedDate"]));
			}
			// var ReservationItemsSet = oModel.getData().allItems;
			// oDialog.open();
			var date = new Date();
			if (this.searchDateObj["selectedDate"] == "") {
				this.searchDateObj["selectedDate"] = dtFormat.format(date);
			}
			if (todayDate.split(".")[0] == date.getDate() - 1) {
				for (var i = 4; i < 8; i++) {
					if (oModel.getData().allItems[i].Flag == "true") {
						oModel.getData().allItems[i].PlannedDateInvCount = todayDate;
					} else {
						oModel.getData().allItems[i].PlannedDateInvCount = "";

					}
				}
				this.getOwnerComponent().getModel("phyModel").refresh();
			}
			if (todayDate.split(".")[0] == date.getDate() - 2) {
				for (var i = 8; i < 12; i++) {
					if (oModel.getData().allItems[i].Flag == "true") {

						oModel.getData().allItems[i].PlannedDateInvCount = todayDate;
					} else {
						oModel.getData().allItems[i].PlannedDateInvCount = "";

					}
				}
				this.getOwnerComponent().getModel("phyModel").refresh();
			}
			if (todayDate.split(".")[0] == date.getDate()) {
				for (var i = 0; i < 4; i++) {
					if (oModel.getData().allItems[i].Flag == "true") {
						oModel.getData().allItems[i].PlannedDateInvCount = todayDate;
					} else {
						oModel.getData().allItems[i].PlannedDateInvCount = "";

					}
				}
				this.getOwnerComponent().getModel("phyModel").refresh();
			}
			var oResponse = oModel.getData().allItems.filter(function (e) {
				return e.PlannedDateInvCount === todayDate;
			});

			if (oResponse.length > 0) {
				// 					var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
				// 						pattern: "dd.MM.YYYY"
				// 					});
				// 					oResponse.forEach(function (obj) {
				// 						var formatedDate = dtFormat1.format(obj.PlannedDateInvCount);
				// 						obj["PlannedDateInvCount"] = formatedDate;
				// 					});
				// 					listModel.getData()["allItems"] = oResponse.results;
				// 					listModel.refresh();
				var results = [];
				var map = {};
				oResponse.filter(function (obj) {
					if (!map.hasOwnProperty(obj.PhyInvRecNo)) {
						map[obj.PhyInvRecNo] = obj;
						results.push(obj);
					}
				});
				listModel.getData()["items"] = results;
				listModel.getData()["allItems"] = oModel.getData().allItems;
				listModel.refresh();

				listModel.setSizeLimit(oResponse.length);
				this.viewSettingDlg();
			} else {
				listModel.getData()["items"] = oResponse;
				listModel.refresh();
				util.showErrorDialog("information", "No record found.");
			}

			// oModel.read("/PhysicalInvItemSet", {
			// 	filters: [
			// 		new sap.ui.model.Filter("UserID", "EQ", this.getOwnerComponent().getModel("UserDefaultModel").getData().items[0].userid),
			// 		new sap.ui.model.Filter("PlannedDateInvCount", "EQ", todayDate)
			// 	],
			// 	success: function (oResponse) {
			// 		oDialog.close();
			// 		
			// 		//if (oResponse.results.length > 0) {
			// 		var dtFormat1 = sap.ui.core.format.DateFormat.getDateInstance({
			// 			pattern: "dd.MM.YYYY"
			// 		});
			// 		oResponse.results.forEach(function (obj) {
			// 			var formatedDate = dtFormat1.format(obj.PlannedDateInvCount);
			// 			obj["PlannedDateInvCount"] = formatedDate;
			// 		});
			// 		listModel.getData()["allItems"] = oResponse.results;
			// 		listModel.refresh();
			// 		var results = [];
			// 		var map = {};
			// 		oResponse.results.filter(function (obj) {
			// 			if (!map.hasOwnProperty(obj.PhyInvRecNo)) {
			// 				map[obj.PhyInvRecNo] = obj;
			// 				results.push(obj);
			// 			}
			// 		});
			// 		listModel.getData()["items"] = results;
			// 		listModel.refresh();

			// 		listModel.setSizeLimit(oResponse.results.length);
			// 		this.viewSettingDlg();
			// 		// } else {
			// 		// 	util.showErrorDialog("information", "No record found.");
			// 		// }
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
			var checkFlag = false;
			var scannedValue = oEvent.getSource().getParent().getParent().getParent().getFormElements()[0].getFields()[0].getItems()[1].getText();
			var detailModelData = this.getView().getModel('detailModel').getData().items;
			var sPath, dPath;
			for (var i = 0; i < detailModelData.length; i++) {
				for (var j = 0; j < detailModelData[i].SUArr.length; j++) {
					if (scannedValue === detailModelData[i].SUArr[j].SUNo) {
						sPath = i + 1;
						dPath = j;
						break;
					}
				}
				// break;
			}
			// if(checkFlag === false){
			// 	MessageBox.error("Bin does not exist");
			// } else{
			// 	var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[2].findElements()[sPath].getContent()[1]
			// 	.getItems()[dPath].getContent()[0].getFormContainers()[0].getFormElements()[1];
			// 	sectionTab.getFields()[0].getItems()[1].fireSearch({
			// 		query: oEvent.getSource().getParent().getItems()[1].getValue()
			// 		});
			// }

			var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[2].findElements()[sPath].getContent()[1]
				.getItems()[dPath].getContent()[0].getFormContainers()[0].getFormElements()[1];
			sectionTab.getFields()[0].getItems()[1].fireSubmit({
				query: oEvent.getSource().getParent().getItems()[1].getValue()
			});
		},
		onValidateBinBtn: function (oEvent) {
			var bin = oEvent.getSource().getParent().getItems()[1].getValue();
			var selItem = this.getView().getModel('listModel').getData().selectedListItem;
			var sectionTab = this.getView().byId("sampleicontab").getItems()[1].getContent()[1].getFormContainers()[0].getFormElements();
			if (selItem.StoBin === bin) {

				sectionTab[0].getFields()[0].getItems()[1].fireSearch({
					query: oEvent.getSource().getParent().getItems()[1].getValue()
				});
			} else {
				var scanErrMsg = "Bin does not exist";
				util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
				// 				util.setBorderColor(sectionTab[0].getFields()[0].getItems()[1], "Error");
			}

		},
		
		
		//@@toValidateData
		onValidateData: function (oEvent) {
			var dataInput = oEvent.getSource().getValue().trim();
			if (dataInput) {
				// var oDialog = util.showLoader();
				var oControl = oEvent.getSource().getParent().getItems()[1];
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				if (oControl.getCustomData()[2]) {
					// oDialog.open();
					// var url, filters = [];
					if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
						var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
						var atemp = stemp.split(",");
						// for (var i = 0; i < atemp.length; i++) {
						// 	if (i === 0) {
						// 		filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue().trim()));
						// 	}
						// }
					}

					var selItem = this.getView().getModel('listModel').getData().selectedListItem;

					if (selItem) {

						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							// for (var i = 0; i < oResponse.results.length; i++) {
							if (selItem.StoBin === dataInput) {
								oControl.setEnabled(false);
								oButton.setEnabled(false);
								util.setBorderColor(oControl, "None");
								util.setBorderColor(oControl, "Success");
								this.bindBin(selItem);
								util.handleScanStatus(oControl, "Success", null);
								this.getView().byId("btnSave").setEnabled(true);
								// break;
							} else {
								var scanErrMsg = "Bin does not exist";
								util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
							}
							// }
						}
						// 								if (oControl.getCustomData()[1].getValue() === "Save") {
						// 									util.handleScanStatus(oControl, "Success", null);
						// 									this.getView().byId("btnSave").setEnabled(true);
						// 								} else {
						// 									var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
						// 										oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						// 									util.handleScanStatus(oControl, "Success", oNextControl);
						// 									this.handleFocus(this, oNextControl);
						// 								}
					} else {
						var sText;
						util.handleScanStatus(oControl, "Error", null);
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							navigator.vibrate([200, 100, 200]);
						}
						var title = oControl.getCustomData()[2].getValue().split("/")[2] + ":" + oControl.getValue();
						if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
							sText = this.oResourceModel.getText("suBinScan_binErrMsg");
						}
						util.showErrorDialog("error", sText, null, null, null, title);
						util.setBorderColor(oControl, "Error");
						// util.handleScanStatus(oControl, "Error", null);
						// if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						// 	navigator.vibrate([200, 100, 200]);
						// }
						// var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
						// var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
						// util.showErrorDialog("error", sText, null, null, null, title);
						// util.setBorderColor(oControl, "Error");
					}
					// url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
					// util.readData.call(this, {
					// 	url: url,
					// 	filters: filters,
					// 	success: function (oResponse) {
					// 		oDialog.close();
					// 		var selItem = this.getView().getModel('listModel').getData().selectedListItem;

					// 		if (oResponse.results.length > 0) {
					// 			oControl.setEnabled(false);
					// 			oButton.setEnabled(false);
					// 			util.setBorderColor(oControl, "None");
					// 			util.setBorderColor(oControl, "Success");

					// 			if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
					// 				for (var i = 0; i < oResponse.results.length; i++) {
					// 					if (selItem.StoBin === oResponse.results[i].StoBin && selItem.StoTyp === oResponse.results[i].StoType) {
					// 						this.bindBin(oResponse.results[i]);
					// 						break;
					// 					}
					// 				}
					// 			}
					// 			if (oControl.getCustomData()[1].getValue() === "Save") {
					// 				util.handleScanStatus(oControl, "Success", null);
					// 				this.getView().byId("btnSave").setEnabled(true);
					// 			} else {
					// 				var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
					// 					oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					// 				util.handleScanStatus(oControl, "Success", oNextControl);
					// 				this.handleFocus(this, oNextControl);
					// 			}
					// 		} else {
					// 			var sText;
					//                           util.handleScanStatus(oControl, "Error", null);
					//                           if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					//                               navigator.vibrate([200, 100, 200]);
					//                           }
					//                           var title = oControl.getCustomData()[2].getValue().split("/")[2] + ":" + oControl.getValue();
					//                           if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
					//                               sText = this.oResourceModel.getText("suBinScan_binErrMsg");
					//                           }
					//                           util.showErrorDialog("error", sText, null, null, null, title);
					//                           util.setBorderColor(oControl, "Error");
					// 			// util.handleScanStatus(oControl, "Error", null);
					// 			// if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					// 			// 	navigator.vibrate([200, 100, 200]);
					// 			// }
					// 			// var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
					// 			// var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
					// 			// util.showErrorDialog("error", sText, null, null, null, title);
					// 			// util.setBorderColor(oControl, "Error");
					// 		}
					// 	}.bind(this),
					// 	error: function (err) {
					// 		oDialog.close();
					// 		var errMsg = null;
					// 		if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
					// 			504) {
					// 			errMsg = err.message;
					// 		}
					// 		if (err.responseText) {
					// 			errMsg = JSON.parse(err.responseText).error.message.value;
					// 		}
					// 		util.showErrorDialog("error", null, errMsg, null, null, "Error");
					// 	}
					// });
				} else {
					// if (oControl.getCustomData()[1].getValue() === "Save") {
					// 	util.handleScanStatus(oControl, "Success", null);
					// 	this.getView().byId("btnSave").setEnabled(true);
					// } else {
					//this.getOwnerComponent().getModel('enterValModel').getData().enteredSU = oControl.getValue();
					//this.getOwnerComponent().getModel('enterValModel').refresh();
					this.validateSU(oControl);

					// }
				}
			} else {
				oEvent.getSource().getParent().getItems()[1].setValue("");
				oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
				oEvent.getSource().getParent().getItems()[2].setEnabled(false);
			}
		},

		onCheckSelected: function (oEvent) {
			var flag = oEvent.getParameter("selected");
			var sPath = oEvent.getSource().getBindingContext("detailModel").getPath().split("/");
			var detailData = this.getView().getModel("detailModel").getData().items;
			detailData[sPath[2]].SUArr[sPath[4]].checkFlag = flag;
			var oControl = oEvent.getSource().getParent().getParent().getParent().getFormElements()[1].getFields()[0].getItems();
			if (flag === true) {
				detailData[sPath[2]].SUArr[sPath[4]].countQtyInp = "0";
				oControl[0].setSrc("sap-icon://sys-enter").setColor("#2B7D2B");
				oControl[1].setEnabled(false);
				oControl[2].setEnabled(false);
				util.setBorderColor(oControl[1], "None");
			} else {
				detailData[sPath[2]].SUArr[sPath[4]].countQtyInp = "";
				oControl[0].setSrc('sap-icon://dummy');
			}
			this.getView().getModel("detailModel").refresh();
		},
		//@@toValidateSU
		validateSU: function (oControl) {
			var that = this;
			var suVal = oControl.getValue();
			if (suVal > 0) {
				var validatedSUArr = that.getView().getModel('detailModel').getData().items;
				if (validatedSUArr.length > 0) {
					util.handleScanStatus(oControl, "Success", null);
				} else {
					that.handleValidationForSU(that, oControl, suVal, validatedSUArr);
				}
			} else {
				util.handleScanStatus(oControl, "Error");
			}
		},
		handleValidationForSU: function (that, oControl, suVal, validatedSUArr) {
			var SUTOSetModel = that.getView().getModel("SUTOSetModel");
			var SUToArr = SUTOSetModel.getData().SUTOSetModel;
			that.validatedSU = "";
			//SUToArr.forEach(function (obj) {
			for (var i = 0; i < SUToArr.length; i++) {
				if (SUToArr[i].DestinationSU === suVal) {
					that.validatedSU = SUToArr[i];
					validatedSUArr.push(SUToArr[i]);
					that.getView().getModel("detailModel").getData().items = SUToArr[i];
					that.getView().getModel("detailModel").refresh();
					var labelCountTxt = that.getView().getModel('SUTOSetModel').getData().SUTOSetCount;
					that.labelCountTxtArr = labelCountTxt.split("/");
					var diffVal = "",
						labelCnt = "",
						oNextControl = "",
						vMsg;
					if (Number(that.labelCountTxtArr[1]) === 1) {
						diffVal = Number(that.labelCountTxtArr[1]) - Number(that.labelCountTxtArr[0]);
						that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + diffVal;
						labelCnt = that.labelCountTxtArr.join('/');
						that.getView().getModel('SUTOSetModel').getData().SUTOSetCount = labelCnt;
						that.getView().getModel('SUTOSetModel').refresh();
						oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
							oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
						util.handleScanStatus(oControl, "Success", oNextControl);
						that.handleFocus(that, oNextControl);
					} else {
						if (that.stopBtnFlag) {
							that.labelCountTxtArr[0] = Number(that.labelCountTxtArr[0]) + 1;
							labelCnt = that.labelCountTxtArr.join('/');
							that.getView().getModel('SUTOSetModel').getData().SUTOSetCount = labelCnt;
							that.getView().getModel('SUTOSetModel').refresh();
							if (that.labelCountTxtArr[0] === Number(that.labelCountTxtArr[1])) {
								that.stopBtnFlag = false;
								that.getView().getModel('detailModel').getData().stopScanBtn = false;
								that.getView().getModel('detailModel').refresh();
								oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[5].getFields()[
									0].getItems()[1];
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
									oNextControl = that.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[
										oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
									util.handleScanStatus(oControl, "Success", oNextControl);
									that.handleFocus(that, oNextControl);
								} else {
									that.stopBtnFlag = true;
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
			//});

			if (Object.keys(that.validatedSU).length === 0) {
				vMsg = "No SU found for this GR.";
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
			this.stopBtnFlag = false;
			var oControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[4].getFields()[
				0].getItems()[1];
			oControl.setValue(this.validatedSU.DestinationSU);
			var oNextControl = this.getView().byId("sampleicontab").getItems()[1].getContent()[0].findElements()[0].getFormElements()[5].getFields()[
				0].getItems()[1];
			util.handleScanStatus(oControl, "Success", oNextControl);
			this.handleFocus(this, oNextControl);
			this.getView().getModel('detailModel').getData().stopScanBtn = false;
			this.getView().getModel('detailModel').refresh();
		},
		//@@toGetSUTOSetData
		getSUTOSet: function (refreshFlag) {
			var oModel = this.getOwnerComponent().getModel();
			var listModel = this.getView().getModel('listModel');
			var MaterialDocument = listModel.getData()['selectedListItem']['MaterialDocument'],
				MaterialDocumentItem = listModel.getData()['selectedListItem']['MaterialDocumentItem'];
			var oDialog = util.showLoader();
			oDialog.open();
			oModel.read("/SUTOSet", {
				filters: [new sap.ui.model.Filter("GRNo", "EQ", MaterialDocument),
					new sap.ui.model.Filter("GRItem", "EQ", MaterialDocumentItem)
				],
				success: function (oResponse) {
					oDialog.close();
					if (oResponse.results.length > 0) {
						this.getView().setModel(new sap.ui.model.json.JSONModel({
							SUTOSetModel: oResponse.results,
							SUTOSetCount: '0/' + oResponse.results.length,
						}), "SUTOSetModel");
						this.totalSUTO = oResponse.results.length;
						this.getView().getModel('SUTOSetModel').setSizeLimit(oResponse.results.length);
					} else {
						if (refreshFlag) {
							//this.onClearPress();
							this.getView().byId("sampleicontab").setSelectedKey(this.getView().byId("sampleicontab").getItems()[0].getKey());
							this.getList();
						}
					}
				}.bind(this),
				error: function (err) {
					oDialog.close();
					var oErrMsg = null;
					if ([500, 503, 502].indexOf(Number(err.statusCode)) !== -1) {
						oErrMsg = err.message;
					}
					if (Number(err.statusCode) === 403) {
						oErrMsg = err.responseText;
					}
					if (err.responseText && !oErrMsg) {
						oErrMsg = JSON.parse(err.responseText).error.message.value;
					}
					util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
				}.bind(this)
			});
		},
		//@@handleSelectListItem
		onListPress: function (oEvent) {
			var searchFieldCntrl = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[
				0].getFields()[0].getItems()[0];
			searchFieldCntrl.setValue("");
			searchFieldCntrl.getDomRef().children[0].children[0].value = "";

			var icontab = this.getView().byId("sampleicontab");
			var titleText = this.oResourceModel.getText("phyInvDoc_icontab2");
			icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText)
			var oListItem = oEvent.getSource().getBindingContext('listModel').getObject();
			var listModel = this.getView().getModel('listModel');
			listModel.getData()['selectedListItem'] = oListItem;
			listModel.refresh();
			var phyInv = listModel.getData()['selectedListItem'].PhyInvRecNo;
			var allItems = listModel.getData()["allItems"].filter(function (e) {
				return e.PhyInvRecNo === phyInv;
			});
			var allItemsArr = allItems.map(function (item) {
				return item.Material;
			});

			var tempArr1 = [];
			allItemsArr.forEach(function (obj, i) {
				if (allItemsArr.indexOf(obj) === i) {
					tempArr1.push(obj);
				}
			});

			var tempArr2 = [];
			for (var i = 0; i < tempArr1.length; i++) {
				var matNum = tempArr1[i];
				var objP = {
					"materialNum": matNum,
					"materialDesc": "",
					"SUArr": []
				};
				allItems.forEach(function (obj) {
					if (obj.Material === matNum) {
						obj["countQtyInp"] = "";
						obj["checkFlag"] = false;
						objP["materialDesc"] = obj.MaterialName;
						objP["SUArr"].push(obj);
					}
				});
				tempArr2.push(objP);
			}

			this.getView().getModel("detailModel").getData().items = tempArr2;
			this.getView().getModel("detailModel").refresh();
			this.getView().byId("btnclr").setVisible(true);
			this.getView().byId("btnSave").setVisible(true);
		// this.getView().byId("btnScan").setVisible(true);
	
			//this.getView().byId("btnScan").setVisible(true);
			// this.oResourceModel = this.getView().getModel("i18n").getResourceBundle();
			// var titleText = this.oResourceModel.getText("putAway_putaway");
			// icontab.getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			util.onNextIconTab(this, icontab);
			//sap.ui.core.UIComponent.getRouterFor(this).navTo("TemplateDetail", {});
		},
		//@@handleIconTabSelection
		onSelectIconTab: function (oEvent) {
			var titleText;
			if (oEvent.getSource().getItems()[oEvent.getSource().getItems().length - 1].getKey() === oEvent.getSource().getSelectedKey()) {
				this.getView().byId("btnclr").setVisible(true);
				this.getView().byId("btnSave").setVisible(true);
				titleText = this.oResourceModel.getText("phyInvDoc_icontab2");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
			} else {
				this.getView().byId("btnclr").setVisible(false);
				this.getView().byId("btnSave").setVisible(false);
				this.onClearPress();
				titleText = this.oResourceModel.getText("phyInvDoc_phyInvDoc");
				oEvent.getSource().getParent().getCustomHeader().getContentMiddle()[0].setText(titleText);
				this.getView().byId("sampleicontab").getItems()[1].setEnabled(false);
			}
		},
		//@@toClearAllValuesFromPutAwayScreen
		onClearPress: function () {
			var data = this.getView().getModel("detailModel").getData().items;
			data.filter(function (e) {
				return e.SUArr.filter(function (el) {
					el.CountedQty = "";
					el.checkFlag = false;
				});
			});

			this.getView().getModel("detailModel").refresh();
			var oControl = this.byId('sampleicontab').getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[0].
			getFields()[0].getItems();
			oControl[0].setSrc("sap-icon://arrow-right").setColor("#E78C07");
			oControl[1].setValue("").setEnabled(true);
			oControl[2].setEnabled(true);

			var mainList = this.getView().byId("sampleicontab").getItems()[1].getContent()[2].getItems();
			for (var i = 0; i < mainList.length; i++) {
				var formElements = mainList[i].getContent()[1].getItems();
				for (var j = 0; j < formElements.length; j++) {
					var element = formElements[j].getContent()[0].getFormContainers()[0].getFormElements()[1].getFields()[0].getItems()[1];
					if (element.getCustomData().length !== 0) {
						element.setEnabled(false);
						util.handleScanStatus(element, "Null", null);
						element.setValue("");
						element.fireLiveChange();
						util.setBorderColor(element, "None");
					}
				}
			}
						 this.handleResetFilter();

		},
		//@@postingData
		onSave: function () {
			this.popUpflag = true;
			var validatedSUArr = this.getView().getModel('detailModel').getData().items;
			if (this.getView().byId("fromBin").getValue() == "") {
				sap.m.MessageBox.alert("Enter From Bin");
				return;
			}
			var scanedBin = this.getView().getModel("binModel").getData().items.StoBin;
			var flag = true;
			var mainList = this.getView().byId("sampleicontab").getItems()[1].getContent()[2].getItems();
			for (var i = 0; i < mainList.length; i++) {
				var formElements = mainList[i].getContent()[1].getItems();
				for (var j = 0; j < formElements.length; j++) {
					var element = formElements[j].getContent()[0].getFormContainers()[0].getFormElements()[1].getFields()[0]
						.getItems()[1];
					if (validatedSUArr[i].SUArr[j].countQtyInp === "") {
						util.setBorderColor(element, "Error");
						flag = false;
					}
				}
			}

			if (flag === true) {
				var oResponseData = this.getView().getModel("listModel").getData().selectedListItem.PhyInvRecNo;

				var oModel = this.getOwnerComponent().getModel("phyModel");

				for (var i = 0; i < oModel.getData().allItems.length; i++) {
					if (oModel.getData().allItems[i].PhyInvRecNo === oResponseData) {
						oModel.getData().allItems[i].Flag = false;
						// break;
					}
				}
				this.getOwnerComponent().getModel("phyModel").refresh();

				var itemModel = this.getView().getModel("listModel").getData().items;
				for (var i = 0; i < itemModel.length; i++) {
					if (itemModel[i].PhyInvRecNo === oResponseData) {
						itemModel.splice(i, 1);
						break;
					}
				}
					this.getView().getModel("listModel").refresh();
this.byId("totalLbl").setText("Total "+this.getView().getModel("listModel").getData().items.length+" items");

				var responseText = "Inventory count added for inventory " + oResponseData;

				util.showErrorDialog("success", responseText, null, function () {
					this.getView().byId("sampleicontab").getParent().getCustomHeader().getContentLeft()[0].firePress();
					this.getView().getModel("listModel").refresh();
					// this.getList();
				}.bind(this), null, "Success");

				// var oTempPostObj = {},
				// 	oUrl = {};
				// oUrl.normal = [];
				// oTempPostObj.normal = [];
				// for (var i = 0; i < validatedSUArr.length; i++) {
				// 	for (var j = 0; j < validatedSUArr[i].SUArr.length; j++) {
				// 		var zeroFlag = "";
				// 		if (validatedSUArr[i].SUArr[j].countQtyInp === 0 || validatedSUArr[i].SUArr[j].countQtyInp === "0") {
				// 			zeroFlag = "X";
				// 		}
				// 		oUrl.normal.push("/PhysicalInvItemSet(WhsNo='" + validatedSUArr[i].SUArr[j].WhsNo + "',PhyInvRecNo='" + validatedSUArr[i].SUArr[
				// 				j].PhyInvRecNo +
				// 			"',PhyInvRecItemNo='" +
				// 			validatedSUArr[i].SUArr[j].PhyInvRecItemNo +
				// 			"',Quant='" + validatedSUArr[i].SUArr[j].Quant + "',InvRecountNo='" + validatedSUArr[i].SUArr[j].InvRecountNo + "')");
				// 		oTempPostObj.normal.push({
				// 			"WhsNo": validatedSUArr[i].SUArr[j].WhsNo,
				// 			"PhyInvRecNo": validatedSUArr[i].SUArr[j].PhyInvRecNo,
				// 			"PhyInvRecItemNo": validatedSUArr[i].SUArr[j].PhyInvRecItemNo,
				// 			"StoTyp": validatedSUArr[i].SUArr[j].StoTyp,
				// 			"StoBin": scanedBin,
				// 			"Material": validatedSUArr[i].SUArr[j].Material,
				// 			"Plant": validatedSUArr[i].SUArr[j].Plant,
				// 			"Batch": validatedSUArr[i].SUArr[j].Batch,
				// 			"CountedQty": validatedSUArr[i].SUArr[j].countQtyInp.toString(),
				// 			"SUNo": validatedSUArr[i].SUArr[j].SUNo,
				// 			"Zero": zeroFlag
				// 		});
				// 	}
				// }
				// var oDialog = util.showLoader();
				// oDialog.open();
				// util.postData.call(this, {
				// 	url: oUrl,
				// 	payload: oTempPostObj,
				// 	success: function (oResponse) {
				// 		// oDialog.close();

				// 		if (oResponse === undefined) {
				// 			var oResponseData = this.getView().getModel("listModel").getData().selectedListItem.PhyInvRecNo;
				// 			var responseText = "Inventory count added for inventory " + oResponseData;

				// 			oDialog.close();
				// 			if (this.popUpflag === true) {
				// 				this.popUpflag = false;
				// 				util.showErrorDialog("success", responseText, null, function () {

				// 					this.getView().byId("sampleicontab").getParent().getCustomHeader().getContentLeft()[0].firePress();
				// 					this.getList();
				// 					// this.getSUTOSet(true);
				// 				}.bind(this), null, "Success");
				// 			}

				// 		} else {
				// 			var oError = JSON.parse(oResponse.__batchResponses[0].response.body);
				// 			var oErrMsg = null;
				// 			if (Number(oResponse.__batchResponses[0].response.statusCode) === 500 || Number(oResponse.__batchResponses[0].response.statusCode) ===
				// 				503) {
				// 				oErrMsg = oResponse.__batchResponses[0].message;
				// 			}
				// 			if (oError.error && !oErrMsg) {
				// 				oErrMsg = oError.error.message.value;
				// 			}
				// 			util.showErrorDialog("error", oErrMsg, null, null, null, "Error");
				// 			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				// 				navigator.vibrate([200, 100, 200]);
				// 			}
				// 		}
				// 	}.bind(this),
				// 	error: function (oError) {
				// 		oDialog.close();
				// 	}.bind(this)
				// }, "PUT");
			}
		},
		//@@toOpenFilterDialog
		handleOpenDialog: function () {
			if (!this._oDialogs) {
				this._oDialogs = {};
			}
			// creates requested dialog if not yet created
			if (!this._oDialogs["Dialog"]) {
				this._oDialogs["Dialog"] = sap.ui.xmlfragment("com.timad.internalwms.Fragment.Dialog", this);
				this.getView().addDependent(this._oDialogs["Dialog"]);
				// Fragment.load({
				// 	name: "com.timad.internalwms.view.Fragment.Dialog",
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
				util.showErrorDialog("error", scanErrMsg, null, null, null, "Error");
			}
		},
		//@@handleScanedVal
		handleScannedBarcode: function (scannedValue) {
			//if any dialog open then close it.
			InstanceManager.getOpenDialogs().forEach(function (f) {
				f.close();
			});
			if (this.getView().byId("sampleicontab").getSelectedKey() === 'phyInvDoc_List') {
				var srchField = this.getView().byId("sampleicontab").getItems()[0].getContent()[0].getFormContainers()[0].getFormElements()[0].getFields()[
					0].getItems()[0];
				srchField.setValue(scannedValue).fireLiveChange();
				this.getView().byId("sampleicontab").getItems()[0].getContent()[1].getItems()[0].firePress();
			} else {
				var oControl = this.byId('sampleicontab').getItems()[1].getContent()[1].getFormContainers()[0].getFormElements()[0].
				getFields()[0].getItems();
				if (oControl[1].getEnabled() === true) {
					oControl[0].setSrc("sap-icon://arrow-right").setColor("#E78C07");
					this.handleFocus(this, oControl[1]);
					oControl[1].setValue(scannedValue).fireSearch({
						query: scannedValue
					});

				} else {
					var detailModelData = this.getView().getModel('detailModel').getData().items;
					var sPath, dPath;
					for (var i = 0; i < detailModelData.length; i++) {
						for (var j = 0; j < detailModelData[i].SUArr.length; j++) {
							if (scannedValue === detailModelData[i].SUArr[j].SUNo) {
								sPath = i + 1;
								dPath = j;
								break;
							}
						}
					}
					var elements = this.getView().byId("sampleicontab").getItems()[1].getContent()[2].findElements();
					for (var i = 1; i < elements.length; i++) {
						var items = elements[i].getContent()[1].getItems();
						for (j = 0; j < items.length; j++) {
							var formContainer = items[j].getContent()[0].getFormContainers()[0];
							var sectionTab = formContainer.getFormElements()[1];
							if (i === sPath && j === dPath) {
								sectionTab.getFields()[0].getItems()[1].getValue() === "" ? sectionTab.getFields()[0].getItems()[1].setEnabled(true).setValue(
									"") : sectionTab.getFields()[0].getItems()[1].setEnabled(true);
								sectionTab.getFields()[0].getItems()[0].setSrc("sap-icon://arrow-right").setColor("#E78C07");
								formContainer.getFormElements()[2].getFields()[0].getItems()[1].setSelected(false);
								this.handleFocus(this, sectionTab.getFields()[0].getItems()[1]);
							} else if (sectionTab.getFields()[0].getItems()[1].getEnabled() === true && sectionTab.getFields()[0].getItems()[1].getValue() ===
								"") {
								sectionTab.getFields()[0].getItems()[1].setEnabled(false);
								sectionTab.getFields()[0].getItems()[0].setSrc("sap-icon://dummy");
							}

						}
					}

					// 					if (sectionTab.getFields()[0].getItems()[1].getCustomData()[0].getKey() ===
					// 						"Laser" && sectionTab.getFields()[0].getItems()[1].getCustomData()[0].getValue() === "Yes") {

					// 						sectionTab.getFields()[0].getItems()[1].setEnabled(true).setValue("");
					// 						sectionTab.getFields()[0].getItems()[0].setSrc("sap-icon://arrow-right").setColor("#E78C07");
					// 						formContainer.getFormElements()[2].getFields()[0].getItems()[1].setSelected(false);
					// 						this.handleFocus(this, sectionTab.getFields()[0].getItems()[1]);
					// 					}

				}

			}
		}
	});

});