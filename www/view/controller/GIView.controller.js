sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"com/crave/bristlecone/utils/controlGenerator",
	"sap/ui/model/Filter",
	"com/crave/bristlecone/utils/util",
	"sap/m/MessageBox",
	"sap/ui/model/json/JSONModel"
], function (Controller, controlGenerator, Filter, util, MessageBox, JSONModel) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GIView", {

			/**
			 * Called when a controller is instantiated and its View controls (if available) are already created.
			 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
			 * @memberOf com.crave.bristlecone.view.GIView
			 */
		// 	 	{
		// 	"icon": "sap-icon://add-product",
		// 	"text": "Issue Against Order",
		// 	"Appid": "CWMS",
		// 	"SubItmId": "*"
		// }, {
		// 	"icon": "sap-icon://cart-2",
		// 	"text": "Issue Against Reservation",
		// 	"Appid": "CWMS",
		// 	"SubItmId": "*"
		// }, {
		// 	"icon": "sap-icon://add-product",
		// 	"text": "Return Against Reservation",
		// 	"Appid": "CWMS",
		// 	"SubItmId": "*"
		// },
		//  {
		// 	"icon": "sap-icon://add-product",
		// 	"text": "Return Against Order",
		// 	"Appid": "CWMS",
		// 	"SubItmId": "*"
		// },
			onInit: function () {
				sap.that = this;

				var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
				oRouter.attachRoutePatternMatched(null, this.onRouteMatch.bind(this));

				document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);
				this.initializeModelTab();
			},
			onLogout: function () {
				util.onLogout.call(this);
			},
			initializeModelTab: function () {
				var oModel = new JSONModel();
				oModel.setData({
					currentDropDown: ""
				});
				this.getOwnerComponent().setModel(oModel, "currentDropDown");
				//to maintain batch picked data
				this.getOwnerComponent().setModel(new JSONModel({
					batchPickedData: [],
					totalPickedQty: 0

				}), "batchPickedData");

				//to maintain batch picked data
				this.getOwnerComponent().setModel(new JSONModel({
					serialPickedData: [],
					totalPickedQty: 0

				}), "serialPickedData");
			},
			onRouteMatch: function (oEvent) {
				//do something
			},
			readConfigFields: function (config, callBack) {
				util.readData.call(this, {
					url: "/FieldConfigSet",
					filters: [new Filter("Appid", "EQ", config.Appid),
						new Filter("SubItmId", "EQ", config.SubItmId)
					],
					success: function (oResponse) {
						if (jQuery.type(callBack) === "function") {
							callBack(oResponse);
						}
					}.bind(this),
					error: function (err) {
						var errMsg = null;
						if (Number(err.statusCode) === 500 || Number(err.statusCode) === 502 || Number(err.statusCode) === 503 || Number(err.statusCode) ===
							504) {
							errMsg = err.message;
						}
						if (err.responseText) {
							errMsg = JSON.parse(err.responseText).error.message.value;
						}
						util.showErrorDialog("error", null, errMsg, err, null, null, null);
					}
				});
			},
			onPanelExpan: function (oEvent) {
				if (oEvent.getSource().hasStyleClass("setIconOfPanelRight_Down")) {
					oEvent.getSource().removeStyleClass("setIconOfPanelRight_Down");
					oEvent.getSource().addStyleClass("setIconOfPanelRight_Up");
				} else {
					oEvent.getSource().addStyleClass("setIconOfPanelRight_Down");
					oEvent.getSource().removeStyleClass("setIconOfPanelRight_Up");
				}
			},

			handleSpaceCheck: function (oControl) {
				oControl.setValue(oControl.getValue().toUpperCase().trim());
			},

			handleInputClearWO: function (oEvent) {
				if (oEvent.getParameter("newValue") === "") {
					this.getView().byId("btnidWO").setEnabled(false);
				} else {
					this.getView().byId("btnidWO").setEnabled(true);
				}
				this.handleScanStatus(this.getView().byId("idWO"), "Scan", null);
			},

			onWOValidation: function (callBack) {
				var oIconTabFilter = this.getView().byId("GIKittingiconTab");
				this.handleSpaceCheck(this.getView().byId("idWO"));
				var oLoader = this.showLoader();
				var sValue = this.getView().byId("idWO").getValue();
				if (sValue) {
					oLoader.open();
					sValue = sValue.replace(/[ ,]+/g, "%20").toUpperCase();
					/*this.getOwnerComponent().getModel().read("/PrdOrdGISetSet", {
						filters: [new Filter("Barcode", "EQ", sValue)],
						success: function (oResponse) {*/
					oLoader.close();
					/*if (oResponse.results.length === 0) {
						var sErr = "Invalid Value" + " : " + sValue;
						this.showErrorDialog(sErr, "Please scan valid Barcode", null, null);
						return;
					}*/
					if (sValue === "00100000424500100041-13797"||sValue === "00100000424500100041-13798"||sValue === "00100000424500100041-13799") {
						var bin,serial,mat;
						if(sValue === "00100000424500100041-13798"){
							bin="X";
							serial="";
							mat ="MAT02";
						}
						if(sValue === "00100000424500100041-13799"){
							bin="";
							serial="X";
							mat="MAT02";
						}
						if(sValue === "00100000424500100041-13797"){
							bin="";
							serial="";
							mat="MAT01";
						}
						this.getView().setModel(new JSONModel({
							WOModel: {
								OrderNo: "1000004245",
								OperNo: "0010",
								StLoc: "ST01",
								MatDesc: "Material 001",
								StkQty: "100",
								StkqtyUom: "EA",
								Material: mat,
								OpenQty: "5",
								BatchReq: bin,
								SerialReq: serial
							}
						}), "WOModel");
						//disable icontabar filter.
						var oIconTabFilterItems = oIconTabFilter.getItems();
						if (this.getView().getModel("WOModel").getData().WOModel.BatchReq || this.getView().getModel("WOModel").getData().WOModel.SerialReq) {
							oIconTabFilterItems[3].setVisible(true);
						} else {
							oIconTabFilterItems[3].setVisible(false);
						}
						this.handleScanStatus(this.getView().byId("idWO"), "Success", null);
						this.onStepNext();
						if (jQuery.type(callBack) === "function") {
							callBack();
						}
					} else {
						var sErr = "Invalid Value" + " : " + sValue;
						this.showErrorDialog(sErr, "Please scan valid Barcode", null, null);
						return;
					}
					/*}.bind(this),
						error: function (oError) {
							oLoader.close();
							var oErrMsg = null;
							if (Number(oError.statusCode) === 500 || Number(oError.statusCode) === 503) {
								oErrMsg = oError.message;
							}
							if (oError.responseText && !oErrMsg) {
								oErrMsg = JSON.parse(oError.responseText).error.message.value;
							}
							var sErr = "Invalid Value" + " : " + sValue;
							this.showErrorDialog(sErr, oErrMsg, oError, null);
							this.handleScanStatus(this.getView().byId("idWO"), "Error", null);
							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								navigator.vibrate([200, 100, 200]);
							}
						}.bind(this)
					});*/
				}
			},

			handleInputClearMat: function (oEvent) {
				if (oEvent.getParameter("newValue") === "") {
					this.getView().byId("btnidMat").setEnabled(false);
				} else {
					this.getView().byId("btnidMat").setEnabled(true);
				}
				this.handleScanStatus(this.getView().byId("idMat"), "Scan", null);
			},

			handleInputClearNum: function (oEvent) {
				if (oEvent.getParameter("newValue") === "") {
					this.getView().byId("btnidPickQty").setEnabled(false);
				} else {
					this.getView().byId("btnidPickQty").setEnabled(true);
				}
				this.handleScanStatus(this.getView().byId("idPickQty"), "Scan", null);
			},

			handleInputClearBin: function (oEvent) {
				if (oEvent.getParameter("newValue") === "") {
					this.getView().byId("btnidBin").setEnabled(false);
				} else {
					this.getView().byId("btnidBin").setEnabled(true);
				}
				this.handleScanStatus(this.getView().byId("idBin"), "Scan", null);
			},

			onBinValidation: function (callBack) {
				this.handleSpaceCheck(this.getView().byId("idBin"));
				var oLoader = this.showLoader();
				var sValue = this.getView().byId("idBin").getValue();
				var refObj = this.getView().getModel("WOModel").getData().WOModel;
				if (sValue) {
					oLoader.open();
					sValue = sValue.replace(/[ ,]+/g, "%20").toUpperCase();
					/*this.getOwnerComponent().getModel().read("/BinValidateSet", {
						filters: [new Filter("ConfrimBin", "EQ", sValue),
							new Filter("Material", "EQ", refObj.Material),
							new Filter("Plant", "EQ", refObj.Plant),
							new Filter("PickQty", "EQ", refObj.PickQty)
						],
						success: function (oResponse) {*/
					oLoader.close();
					/*if (oResponse.results.length === 0) {
						var sErr = "Invalid Value" + " : " + sValue;
						this.showErrorDialog(sErr, "Please scan valid Barcode", null, null);
						return;
					}
					this.getView().setModel(new JSONModel({
						WOModel: oResponse.results[0]
					}), "WOModel");*/
					if (sValue === "R001C") {
						this.handleScanStatus(this.getView().byId("idBin"), "Success", null);
						this.onStepNext();
						if (jQuery.type(callBack) === "function") {
							callBack();
						}
					} else {
						var sErr = "Invalid Value" + " : " + sValue;
						this.showErrorDialog(sErr, "Please scan /enter valid Bin", null, null);
						return;
					}
					/*}.bind(this),
					error: function (oError) {
						oLoader.close();
						var oErrMsg = null;
						if ([500, 503, 502].indexOf(Number(oError.statusCode)) !== -1) {
							oErrMsg = oError.message;
						}
						if (Number(oError.statusCode) === 403) {
							oErrMsg = oError.responseText;
						}
						if (oError.responseText && !oErrMsg) {
							oErrMsg = JSON.parse(oError.responseText).error.message.value;
						}*/
					/*var oErrMsg = null;
					if (Number(oError.statusCode) === 500 || Number(oError.statusCode) === 503) {
						oErrMsg = oError.message;
					}
					if (oError.responseText && !oErrMsg) {
						oErrMsg = JSON.parse(oError.responseText).error.message.value;
					}*/
					/*var sErr = "Invalid Value" + " : " + sValue;
							this.showErrorDialog(sErr, oErrMsg, oError, null);
							this.handleScanStatus(this.getView().byId("idBin"), "Error", null);
							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								navigator.vibrate([200, 100, 200]);
							}
						}.bind(this)
					});*/
				}
			},

			onNumValidation: function (oEvent, callBack) {
				if (oEvent) {
					if (oEvent.getParameters().clearButtonPressed) {
						return;
					}
				}
				this.handleSpaceCheck(this.getView().byId("idPickQty"));
				var sValue = this.getView().byId("idPickQty").getValue();
				//if (sValue) {
				if (sValue === "" || Number(sValue) === 0) {
					this.showErrorDialog("error", "Please Enter Quantity", "Quantity can not be empty or Zero", function () {}.bind(this), null);
					this.handleScanStatus(this.getView().byId("idPickQty"), "Error", null);
					return;
				}
				var refQty = this.getView().getModel("WOModel").getData().WOModel.OpenQty;
				if (parseFloat(sValue) > parseFloat(refQty)) {
					this.showErrorDialog("error", "Please Enter correct Quantity", "Overpicking not allowed", function () {}.bind(this), null);
					return;
				}
				this.handleScanStatus(this.getView().byId("idPickQty"), "Success", this.getView().byId("idBin"));
				this.getView().getModel("WOModel").getData().WOModel.PickQty = sValue;
				this.getView().byId("idBin").setEnabled(true);
				if (jQuery.type(callBack) === "function") {
					callBack();
				}
				//	}
			},

			onMatValidation: function (callBack) {
				var that = this;
				this.handleSpaceCheck(that.getView().byId("idMat"));
				var oLoader = this.showLoader();
				var sValue = that.getView().byId("idMat").getValue();
				if (sValue) {
					var refMat = this.getView().getModel("WOModel").getData().WOModel.Material;
					sValue = sValue.replace(/[ ,]+/g, "%20").toUpperCase();
					if (sValue === refMat) {
						oLoader.close();
						that.handleScanStatus(that.getView().byId("idMat"), "Success", null);
						this.onStepNext();
						if (jQuery.type(callBack) === "function") {
							callBack();
						}
					} else {
						oLoader.close();
						var oErrMsg = "Please enter correct material";
						var sErr = "Invalid Value" + " : " + sValue;
						that.showErrorDialog(sErr, oErrMsg, null, null);
						that.handleScanStatus(that.getView().byId("idMat"), "Error", null);
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							navigator.vibrate([200, 100, 200]);
						}
					}
				}
			},

			showErrorDialog: function (type, message, errorObj, callback, actionArr) {
				MessageBox.error(message, {
					title: type,
					details: errorObj ? errorObj : undefined,
					actions: [MessageBox.Action.CLOSE],
					onClose: function (action) {
						if (jQuery.type(callback) === "function") {
							callback();
						}
					}
				});
			},

			showLoader: function () {
				this.myFunction = function (oEvent) {
					oEvent.getSource().destroy();
				}.bind(this);
				this.busyDialog = new sap.m.BusyDialog({
					text: "Please wait...",
				});
				this.busyDialog.attachClose(null, this.myFunction, this.busyDialog);
				return this.busyDialog;
			},

			barcodeScanner: function (oEvent) {
				/*
							if (oEvent.getSource().getParent().getParent().getLabel() === "WO#") {
								var sWO = oEvent.getSource().getParent().getItems()[0].getValue();
								var sUrl = "PrdOrdGISetSet?$filter=Barcode%20eq%20" + "'" + sWO + "'";
								sap.that.getOwnerComponent().getModel().read(sUrl, null, null, true, function (oResponse) {

									sap.m.MessageToast.show("Success");

								}, function (err) {
									sap.m.MessageBox.error("Something went wrong!", {
										details: err
									});
								});
							}
						*/
			},

			handleScanStatus: function (oControl, Status, oNextControl) {
				var aTemp = oControl.getId().split("--");
				var sId = aTemp[aTemp.length - 1];
				if (Status === "Scan") {
					this.getView().byId("icn" + sId).setSrc("sap-icon://arrow-right");
					this.getView().byId("icn" + sId).setColor("#E78C07");
				} else if (Status === "Success") {
					this.getView().byId("icn" + sId).setSrc("sap-icon://sys-enter");
					this.getView().byId("icn" + sId).setColor("#2B7D2B");
					this.getView().byId("btn" + sId).setEnabled(false);
					oControl.setEnabled(false);
					if (oNextControl !== null) {
						var aTemp1 = oNextControl.getId().split("--");
						var nxtsId = aTemp1[aTemp1.length - 1];
						oNextControl.setEnabled(true);
						this.getView().byId("icn" + nxtsId).setSrc("sap-icon://arrow-right");
						this.getView().byId("icn" + nxtsId).setColor("#E78C07");
						this.getView().byId("btn" + nxtsId).setEnabled(true);
					}
				} else if (Status === "Error") {
					this.getView().byId("icn" + sId).setSrc("sap-icon://message-error");
					this.getView().byId("icn" + sId).setColor("#BB0000");
				} else if (Status === "Null" || Status === null) {
					this.getView().byId("icn" + sId).setSrc("sap-icon://dummy");
				}
			},
			onIconTabBarSelect: function (oEvent) {
				var oModel = this.getView().getModel("WOModel").getData().WOModel,
					oIconTabBar = this.getView().byId("GIKittingiconTab").getItems(),
					oCurrentFocusTab = this.getView().byId("GIKittingiconTab").getSelectedKey(),
					oSecondLastTab = oIconTabBar[oIconTabBar.length - 2],
					oNextTabBtn = null,
					oPostBtn = this.getView().byId("postBtn"),
					oNextBtn = this.getView().byId("nextBtn");
				for (var cnt = 0; cnt < oIconTabBar.length; cnt++) {
					if (oIconTabBar[cnt].getKey() === oCurrentFocusTab) {
						if (cnt < oIconTabBar.length - 1) {
							oNextTabBtn = oIconTabBar[cnt + 1];
						} else {
							oNextTabBtn = oIconTabBar[cnt];
						}
						break;
					}
				}
				if (oSecondLastTab.getKey() === oNextTabBtn.getKey()) {
					oPostBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? false : true);
					oNextBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? true : false);
				} else if (oIconTabBar[oIconTabBar.length - 1].getKey() === oNextTabBtn.getKey()) {
					oPostBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? true : false);
					oNextBtn.setVisible(false);
				} else {
					oPostBtn.setVisible(false);
					oNextBtn.setVisible(true);
				}
			},
			onStepBack: function () {
				var oModel = this.getView().getModel("WOModel").getData().WOModel,
					oIconTabBar = this.getView().byId("GIKittingiconTab").getItems(),
					oCurrentFocusTab = this.getView().byId("GIKittingiconTab").getSelectedKey(),
					oSecondLastTab = oIconTabBar[oIconTabBar.length - 2],
					oNextTabBtn = null,
					oPostBtn = this.getView().byId("postBtn"),
					oNextBtn = this.getView().byId("nextBtn");
				for (var cnt = 1; cnt <= oIconTabBar.length; cnt++) {
					if (oIconTabBar[oIconTabBar.length - cnt].getKey() === oCurrentFocusTab) {
						if (cnt < oIconTabBar.length - 1) {
							oNextTabBtn = oIconTabBar[oIconTabBar.length - (cnt + 1)];
						} else {
							oNextTabBtn = oIconTabBar[oIconTabBar.length - cnt];
						}
						break;
					}
				}
				if (oSecondLastTab.getKey() === oNextTabBtn.getKey()) {
					oPostBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? false : true);
					oNextBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? true : false);
				} else if (oIconTabBar[oIconTabBar.length - 1].getKey() === oNextTabBtn.getKey()) {
					oPostBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? true : false);
					oNextBtn.setVisible(false);
				} else {
					oPostBtn.setVisible(false);
					oNextBtn.setVisible(true);
				}

				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Scan WO#") {
					sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu", {});
					return;
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Confirm Material") {
					this.getView().byId("GIKittingiconTab").setSelectedKey("ScanWO#");
					return;
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Confirm Qty/Bin") {
					this.getView().byId("GIKittingiconTab").setSelectedKey("Confirm Material");
					return;
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Serial/Batch#") {
					this.getView().byId("GIKittingiconTab").setSelectedKey("Confirm Qty/Bin");
					return;
				}

			},
			onStepClear: function (clearAll) {
				var oIconTabFilter = this.getView().byId("GIKittingiconTab"),
					oWOModel = this.getView().getModel("WOModel"),
					oPostBtn = this.getView().byId("postBtn"),
					oNextBtn = this.getView().byId("nextBtn");
				if (oWOModel) {
					var oTemMOdelData = oWOModel.getData().WOModel;
				}
				if (clearAll === true) {
					oIconTabFilter.setSelectedItem(oIconTabFilter.getItems()[0]);
					oPostBtn.setVisible(false);
					oNextBtn.setVisible(true);
				}
				var bClearAll = false;
				if (oIconTabFilter.getSelectedKey() === "ScanWO#") {
					this.getView().byId("idWO").setEnabled(true);
					this.getView().byId("idWO").setValue("");
					this.handleScanStatus(this.getView().byId("idWO"), "Scan", null);
					oWOModel.getData().WOModel = {};
					oWOModel.refresh();
					oPostBtn.setVisible(false);
					oNextBtn.setVisible(true);
					bClearAll = true;
				}
				if (bClearAll || clearAll) {
					var oIndex = oIconTabFilter.getItems().findIndex(function (obj, index) {
						return obj.getKey() === oIconTabFilter.getSelectedKey();

					});
					oIconTabFilter.getItems().forEach(function (obj, index) {
						if (oIndex < index) {
							oIconTabFilter.getItems()[index].setEnabled(false);
						}
						if (clearAll === true) {
							if (index > 0) {
								obj.setEnabled(false);
							}
						}
					});
				}
				if (oIconTabFilter.getSelectedKey() === "Confirm Material" || bClearAll) {
					this.getView().byId("idMat").setEnabled(true);
					this.getView().byId("idMat").setValue("");
					this.handleScanStatus(this.getView().byId("idMat"), "Scan", null);
					bClearAll = true;
				}
				if (oIconTabFilter.getSelectedKey() === "Confirm Qty/Bin" || bClearAll) {
					this.getView().byId("idPickQty").setEnabled(true);
					this.getView().byId("idPickQty").setValue("");
					this.handleScanStatus(this.getView().byId("idPickQty"), "Scan", null);
					this.getView().byId("idBin").setEnabled(true);
					this.getView().byId("idBin").setValue("");
					this.handleScanStatus(this.getView().byId("idBin"), null, null);
				}
				if (oIconTabFilter.getSelectedKey() === "Serial/Batch#" || bClearAll) {
					var oCurrentDropModel = this.getOwnerComponent().getModel("currentDropDown");
					var oTotalPickModel = this.getOwnerComponent().getModel("batchPickedData");
					var oBatchData = this.getView().getModel("batchData");
					var oSerialPickModel = this.getOwnerComponent().getModel("serialPickedData");
					var oSerialData = this.getView().getModel("serialData");

					if (oBatchData) {
						oBatchData.getData().batchData = null;
						oBatchData.refresh();
					}
					if (oSerialData) {
						oSerialData.getData().serialData = null;
						oSerialData.refresh();
					}

					if (oCurrentDropModel) {
						oCurrentDropModel.getData().currentDropDown = "";
						oCurrentDropModel.refresh();
					}
					if (oTotalPickModel) {
						oTotalPickModel.getData().batchPickedData = [];
						oTotalPickModel.getData().totalPickedQty = 0;
						oTotalPickModel.refresh();
					}
					if (oSerialPickModel) {
						oSerialPickModel.getData().serialPickedData = [];
						oSerialPickModel.getData().totalPickedQty = 0;
						oSerialPickModel.refresh();
					}

				}

			},
			onStepNext: function () {
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "ScanWO#") {
					if (this.getView().byId("idWO").getEnabled() === true) {
						this.showErrorDialog("Error", "Please Scan Valid Barcode", null, null);
						return false;
					}
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Confirm Material") {
					if (this.getView().byId("idMat").getEnabled() === true) {
						this.showErrorDialog("Error", "Please enter correct Material", null, null);
						return false;
					}
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Confirm Qty/Bin") {
					if (this.getView().byId("idPickQty").getEnabled() === true) {
						this.showErrorDialog("Error", "Please enter correct Quantity", null, null);
						return false;
					} else if (this.getView().byId("idBin").getEnabled() === true) {
						this.showErrorDialog("Error", "Please enter correct Bin", null, null);
						return false;
					} else if (this.getView().byId("idSSI").getSelected() === true && this.getView().byId("idVenCus").getEnabled() === "") {
						this.showErrorDialog("Error", "Please enter Vendor / Customer", null, null);
						return false;
					}
				}
				var oModel = this.getView().getModel("WOModel").getData().WOModel,
					oIconTabBar = this.getView().byId("GIKittingiconTab").getItems(),
					oCurrentFocusTab = this.getView().byId("GIKittingiconTab").getSelectedKey(),
					oSecondLastTab = oIconTabBar[oIconTabBar.length - 2],
					oNextTabBtn = null,
					oPostBtn = this.getView().byId("postBtn"),
					oNextBtn = this.getView().byId("nextBtn");
				for (var cnt = 0; cnt < oIconTabBar.length; cnt++) {
					if (oIconTabBar[cnt].getKey() === oCurrentFocusTab) {
						if (cnt < oIconTabBar.length - 1) {
							oNextTabBtn = oIconTabBar[cnt + 1];
						} else {
							oNextTabBtn = oIconTabBar[cnt];
						}
						break;
					}
				}
				if (!oNextTabBtn.getVisible()) {
					return;
				}
				if (oSecondLastTab.getKey() === oNextTabBtn.getKey()) {
					oPostBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? false : true);
					oNextBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? true : false);
				} else if (oIconTabBar[oIconTabBar.length - 1].getKey() === oNextTabBtn.getKey()) {
					oPostBtn.setVisible(oModel.BatchReq || oModel.SerialReq ? true : false);
					oNextBtn.setVisible(false);
				} else {
					oPostBtn.setVisible(false);
					oNextBtn.setVisible(true);
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "ScanWO#") {
					oNextTabBtn.setEnabled(true);
					this.getView().byId("GIKittingiconTab").setSelectedKey(oNextTabBtn.getKey());
					//this.getView().byId("confmat").setEnabled(true);
					return;
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Confirm Material") {
					oNextTabBtn.setEnabled(true);
					this.getView().byId("GIKittingiconTab").setSelectedKey(oNextTabBtn.getKey());
					//	this.getView().byId("GIKittingiconTab").setSelectedKey("Confirm Qty/Bin");
					//this.getView().byId("confqty").setEnabled(true);
					return;
				}
				if (this.getView().byId("GIKittingiconTab").getSelectedKey() === "Confirm Qty/Bin") {
					oNextTabBtn.setEnabled(true);
					this.getView().byId("GIKittingiconTab").setSelectedKey(oNextTabBtn.getKey());
					//this.getView().byId("GIKittingiconTab").setSelectedKey("Serial/Batch#");
					//this.getView().byId("serbatch").setEnabled(true);
					return;
				}
			},
			handlelaserscan: function () {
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
								this.handlelaserScanData(oResult);
							}
						}.bind(this));
				}
			},
			handlelaserScanData: function (result) {
				var that = this;
				var oMat = that.getView().byId("idMat");
				var idQty = that.getView().byId("idQty");
				var idWO = that.getView().byId("idWO");
				var idBin = that.getView().byId("idBin");
				sap.m.InstanceManager.closeAllDialogs();
				if (result) {
					var res = result;
					var idiconTab = that.getView().byId("GIKittingiconTab").getSelectedKey();
					res = res.replace(/(\r\n|\n|\r)/gm, "");
					if (idWO.getEnabled() === true && idiconTab === "ScanWO#") {
						idWO.setValue(res);
						that.onWOValidation(function () {
							this.onStepNext();
						}.bind(this));
					} else if (oMat.getEnabled() === true && idiconTab === "Confirm Material") {
						oMat.setValue(res);
						that.onMatValidation(function () {
							this.onStepNext();
						}.bind(this));
					} else if (idBin.getEnabled() === true && idiconTab === "Confirm Qty/Bin") {
						idBin.setValue(res);
						that.onNumValidation(null, function () {
							that.onBinValidation(function () {
								this.onStepNext();
							}.bind(this));
						}.bind(this));

					}
				}

			},
			onPost: function () {

				if (this.onStepNext() === false) {
					return;
				}
				util.showErrorDialog("success", null, "TO " + 1000006826 + " confirmed successfully.", null, function () {
					this.onStepClear(true);
				}.bind(this), null, null);
				/*var oModelData = this.getView().getModel("WOModel").getData().WOModel,
					nVenCusLength = this.getView().byId("idVenCus").getMaxLength(),
					oTotalPickModel = this.getOwnerComponent().getModel("batchPickedData"),
					oSerialPickModel = this.getView().getModel("serialPickedData"),
					oTempPostObj = {},
					oUrl = {};
				oUrl.normal = "/PrdOrdGISetSet";
				oTempPostObj.normal = [{
					"Barcode": oModelData.Barcode,
					"OrderNo": oModelData.OrderNo,
					"OperNo": oModelData.OperNo,
					"ItemNo": oModelData.ItemNo,
					"ReservNo": oModelData.ReservNo,
					"ResItem": oModelData.ResItem,
					"Material": oModelData.Material,
					"Plant": oModelData.Plant,
					"MatConf": oModelData.MatConf,
					"OpenQty": oModelData.OpenQty,
					"OpenUom": oModelData.OpenUom,
					"StkQty": oModelData.StkQty,
					"StkqtyUom": oModelData.StkqtyUom,
					"StLoc": oModelData.StLoc,
					"PickQty": oModelData.PickQty,
					"StBin": oModelData.StBin,
					"SpstInd": oModelData.SpstInd,
					"Vendor": util.zeroPad(oModelData.Vendor, nVenCusLength > 0 ? nVenCusLength : 10),
					"ConfBin": oModelData.ConfBin
				}];
				if (oModelData.BatchReq && oTotalPickModel) {
					var oTemp = oTotalPickModel.getData().batchPickedData === null ? [] : oTotalPickModel.getData().batchPickedData;
					if (oTemp.length === 0) {
						return;
					}
					oTempPostObj.batch = [];
					oUrl.batch = "/$100/toBatch";
					oTotalPickModel.getData().batchPickedData.forEach(function (obj) {
						var oTempSerialObj = {
							"OrderNo": oModelData.OrderNo ? oModelData.OrderNo : "",
							"BatchNo": obj.BatchNo ? obj.BatchNo : "",
							"Material": obj.Material ? obj.Material : "",
							"Plant": obj.Plant ? obj.Plant : "",
							"StLoc": obj.StLoc ? obj.StLoc : "",
							"CreatedOn": new Date(),
							"SpecStkInd": oModelData.SpecStkInd ? oModelData.SpecStkInd : "",
							"Vendor": oModelData.Vendor ? oModelData.Vendor : "",
							"SalesDoc": obj.SalesDoc ? obj.SalesDoc : "",
							"CustNo": obj.CustNo ? obj.CustNo : "",
							"Quantity": obj.Quantity.toString()

						};
						oTempPostObj.batch.push(oTempSerialObj);
					});
				}
				if (oModelData.SerialReq && oSerialPickModel) {
					var oTemp = oSerialPickModel.getData().serialPickedData === null ? [] : oSerialPickModel.getData().serialPickedData;
					if (oTemp.length === 0) {
						return;
					}
					oTempPostObj.serial = [];
					oUrl.serial = "/$100/toSerialNo";
					oSerialPickModel.getData().serialPickedData.forEach(function (obj) {
						var oTempSerialObj = {
							"OrderNo": oModelData.OrderNo ? oModelData.OrderNo : "",
							"SerialNum": obj.SerialNum,
							"Material": obj.Material ? obj.Material : "",
							"Plant": obj.Plant ? obj.Plant : "",
							"StLoc": obj.StLoc ? obj.StLoc : "",
							"EquipNo": obj.EquipNo ? obj.EquipNo : "",
						};
						oTempPostObj.serial.push(oTempSerialObj);
					});
				}

				var oLoader = this.showLoader();
				oLoader.open();
				//oTempPostObj.batch[0].CreatedOn = new Date();
				util.postData.call(this, {
					url: oUrl,
					payload: oTempPostObj,
					success: function (oResponse) {
						if (oResponse.__batchResponses) {
							if (oResponse.__batchResponses[0].__changeResponses) {
								var oResponseData = oResponse.__batchResponses[0].__changeResponses[0].data;
								oLoader.close();
								util.showErrorDialog("success", null, "TO " + oResponseData.TransOrdNo + " confirmed successfully.", null, function () {
									this.onStepClear(true);
								}.bind(this), null, null);
							} else if (oResponse.__batchResponses[0].message) {
								var oError = JSON.parse(oResponse.__batchResponses[0].response.body);
								var oErrMsg = null;
								if (Number(oResponse.__batchResponses[0].response.statusCode) === 500 || Number(oResponse.__batchResponses[0].response.statusCode) ===
									503) {
									oErrMsg = oResponse.__batchResponses[0].message;
								}
								if (oError.error && !oErrMsg) {
									oErrMsg = oError.error.message.value;
								}
								this.showErrorDialog("Error", oErrMsg, oError, null);
								if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
									navigator.vibrate([200, 100, 200]);
								}
							}
						}

					}.bind(this),
					error: function (oError) {
						oLoader.close();
					}.bind(this)
				});*/
			},

			OnDialogue_Src: function (oEvent) {
					this.inputId = oEvent.getSource().getId();
					var oCntrolId = this.inputId.split("--");
					var oVizmodel = this.getOwnerComponent().getModel("currentDropDown");
					oVizmodel.getData().currentDropDown = this.inputId.split("--")[1];
					// create value help dialog
					if (!this._valueHelpDialog_src) {
						this._valueHelpDialog_src = sap.ui.xmlfragment(
							"com.crave.bristlecone.view.BatchSerial",
							this
						);
						this.getView().addDependent(this._valueHelpDialog_src);

					}
					oVizmodel.refresh();
					/*var url = "/BatchSet",
				spclstock, vendor, filter = [];
			var vencus = this.getView().byId("idVenCus").getValue();
			var oModelData = this.getView().getModel("WOModel").getData().WOModel,
				oBatchModel = this.getView().getModel("batchData"),
				oBatchReadStatus = false,
				oSerialModel = this.getView().getModel("serialData"),
				oSerialReadStatus = false;

			filter.push(new Filter("Material", "EQ", oModelData.Material));
			filter.push(new Filter("Plant", "EQ", oModelData.Plant));

			if (oCntrolId.indexOf("InpSerial") !== -1) {
				url = "/SerialNoSet";
				filter.push(new Filter("StLoc", "EQ", oModelData.StLoc));
				if (oSerialModel) {
					if (oSerialModel.getData().serialData) {
						oSerialReadStatus = false;
						oBatchReadStatus = false;
					} else {
						oSerialReadStatus = true;
					}
				} else {
					oSerialReadStatus = true;
				}
			} else {
				filter.push(new Filter("SpecStkInd", "EQ", oModelData.SpstInd));
				filter.push(new Filter("Vendor", "EQ", vencus));
				if (oBatchModel) {
					if (oBatchModel.getData().batchData) {
						oBatchReadStatus = false;
						oSerialReadStatus = false;
					} else {
						oBatchReadStatus = true;
					}
				} else {
					oBatchReadStatus = true;
				}
			}
			if (oBatchReadStatus || oSerialReadStatus) {
				this.getOwnerComponent().getModel().read(url, {
					filters: filter,
					success: function (oResponse) {
						if (oCntrolId.indexOf("InpSerial") !== -1) {
*/
					this.getView().setModel(new JSONModel({
						serialData: [{
							SerialNum: "S0001257",
							StLoc: "SL001",
							Quantity: "1",
							EquipNo: "Eq0001"
						}, {
							SerialNum: "S0001258",
							StLoc: "SL002",
							Quantity: "1",
							EquipNo: "Eq0001"
						}, {
							SerialNum: "S0001259",
							StLoc: "SL003",
							Quantity: "1",
							EquipNo: "Eq0001"
						},
						{
							SerialNum: "S0001260",
							StLoc: "SL003",
							Quantity: "1",
							EquipNo: "Eq0001"
						},
						{
							SerialNum: "S0001261",
							StLoc: "SL003",
							Quantity: "1",
							EquipNo: "Eq0001"
						}]
					}), "serialData");
					/*} else {*/
					this.getView().setModel(new JSONModel({
						batchData: [{
							BatchNo: "B100012",
							StLoc: "SL001",
							Quantity: "3",
							Material: "MAT02"
						}, {
							BatchNo: "B100013",
							StLoc: "SL002",
							Quantity: "4",
							Material: "MAT02"
						}, {
							BatchNo: "B100014",
							StLoc: "SL003",
							Quantity: "8",
							Material: "MAT02"
						}]
					}), "batchData");
					//}

					/*}.bind(this),
					error: function (oError) {
						//oLoader.close();
						var oErrMsg = null;
						if (Number(oError.statusCode) === 500 || Number(oError.statusCode) === 503) {
							oErrMsg = oError.message;
						}
						if (oError.responseText && !oErrMsg) {
							oErrMsg = JSON.parse(oError.responseText).error.message.value;
						}
						//	var sErr = "Invalid Value" + " : " + sValue;
						this.showErrorDialog("Error", oErrMsg, oError, null);
						this.handleScanStatus(this.getView().byId("idWO"), "Error", null);
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							navigator.vibrate([200, 100, 200]);
						}
					}.bind(this)
				});*/
			//	}
				// open value help dialog filtered by the input value
			this._valueHelpDialog_src.open();
		},
		onDialogClose: function (oEvent) {
			oEvent.getSource().getParent().getSubHeader().getContentMiddle()[0].setValue(null);
			oEvent.getSource().getParent().close();
		},
		_handleValueHelpSearch_tar: function (evt) {
			var oSwitch = this.inputId.split("--")[1];
			var sValue = evt.getParameter("query");
			var oFilter = null;
			switch (oSwitch) {
			case "InpBatch":
				oFilter = new sap.ui.model.Filter([
					new sap.ui.model.Filter("BatchNo", sap.ui.model.FilterOperator.Contains, sValue),
					new sap.ui.model.Filter("StLoc", sap.ui.model.FilterOperator.Contains, sValue)
				], false);
				break;
			case "InpSerial":
				oFilter = new sap.ui.model.Filter([
					new sap.ui.model.Filter("EquipNo", sap.ui.model.FilterOperator.Contains, sValue),
					new sap.ui.model.Filter("SerialNum", sap.ui.model.FilterOperator.Contains, sValue)
				], false);
				break;
			}
			sap.ui.getCore().byId(oSwitch + "1").getBinding("items").filter(oFilter === null ? null : oFilter);
		},

		_handleValueHelpClose_tar: function (evt) {
			var oSelectedItem = evt.getSource(),
				oId = oSelectedItem.getParent().getId().split("--");
			if (oSelectedItem) {
				if (oId.indexOf("InpBatch1") !== -1) {
					var oListItemContext = oSelectedItem.getBindingContext("batchData");
					if (oListItemContext) {
						this.addBatchQty(oListItemContext);
					}
				} else {
					var oListItemContext1 = oSelectedItem.getBindingContext("serialData");
					if (oListItemContext1) {
						this.addSerialQty(oListItemContext1);
					}
				}

			}
			evt.getSource().getParent().getBinding("items").filter([]);
			oSelectedItem.getParent().getParent().getSubHeader().getContentMiddle()[0].setValue(null);
			oSelectedItem.getParent().getParent().close();
		},
		addBatchQty: function (contextObj) {
			var oBatchPickModel = this.getView().getModel("batchPickedData"),
				oBatchPickData = oBatchPickModel.getData().batchPickedData,
				oBatchDataModel = this.getView().getModel("batchData"),
				sPath = contextObj.getPath(),
				oContextDataObj = contextObj.getObject(),
				oWOModel = this.getView().getModel("WOModel").getData().WOModel,
				oRequiredQty = Number(oWOModel.PickQty),
				oTempRequiredQty = Number(oWOModel.PickQty),
				totalqty = 0,
				isBatchAvilable = oBatchPickData.length > 0 ? false : true,
				isSameBatch = false,
				oTempObj = {};

			oBatchPickData.forEach(function (obj) {
				totalqty = totalqty + Number(obj.Quantity);
				if (obj.BatchNo === oContextDataObj.BatchNo) {
					isBatchAvilable = true;
				}
			});

			oTempRequiredQty = oRequiredQty - totalqty;
			// if (isBatchAvilable) {
			// 	if (Number(oContextDataObj.Quantity) < 0) {
			// 		return;
			// 	}
			// 	if (totalqty < oRequiredQty) {
			// 		for (var cnt = 0; cnt < oBatchPickData.length; cnt++) {
			// 			if (oBatchPickData[cnt].BatchNo === oContextDataObj.BatchNo) {
			// 				oBatchPickData[cnt].Quantity = Number(oBatchPickData[cnt].Quantity) + oTempRequiredQty;
			// 				oBatchPickModel.getData().totalPickedQty = oBatchPickModel.getData().totalPickedQty + oTempRequiredQty;
			// 				oBatchDataModel.setProperty(sPath + "/Quantity", (Number(oContextDataObj.Quantity) - oTempRequiredQty).toFixed(3));
			// 			}
			// 		}
			// 	} else {
			// 		if (totalqty === oRequiredQty) {
			// 			MessageBox.error("Qty can not be more than confirm Qty.");
			// 		}
			// 	}
			// } else
			if (isBatchAvilable) {
				if (oTempRequiredQty > 0) {
					oTempObj.Quantity = Number(oContextDataObj.Quantity) <= oTempRequiredQty ? Number(oContextDataObj.Quantity) : oTempRequiredQty;
					oTempObj.BatchNo = oContextDataObj.BatchNo;
					oTempObj.Material = oContextDataObj.Material;
					oTempObj.Plant = oContextDataObj.Plant;
					oTempObj.StLoc = oContextDataObj.StLoc;
					oBatchPickModel.getData().totalPickedQty = totalqty + oTempObj.Quantity;
					oBatchDataModel.setProperty(sPath + "/Quantity", (Number(oContextDataObj.Quantity) - oTempObj.Quantity).toFixed(3));
					oBatchPickModel.getData().batchPickedData.push(oTempObj);
				} else {
					if (totalqty === oRequiredQty) {
						MessageBox.error("Qty can not be more than confirm Qty.");
					}
				}
			} else {
				if (oBatchPickData.length > 0) {
					MessageBox.error("Single Batch selection allowed.");
				}
			}
			oBatchPickModel.refresh();
		},
		deleteBatchPick: function (oEvent) {
			var oBatchPickModel = this.getView().getModel("batchPickedData"),
				oBatchDataModel = this.getView().getModel("batchData"),
				oBatchData = oBatchDataModel.getData().batchData,
				oDeletedItemContext = oEvent.getParameters().listItem.getBindingContext("batchPickedData"),
				oDeletedItem = oDeletedItemContext.getObject(),
				sPath = oDeletedItemContext.getPath().split("/")[2];

			for (var cnt = 0; cnt < oBatchData.length; cnt++) {
				if (oBatchData[cnt].BatchNo === oDeletedItem.BatchNo) {
					oBatchData[cnt].Quantity = (Number(oBatchData[cnt].Quantity) + Number(oDeletedItem.Quantity)).toFixed(3);
					oBatchPickModel.getData().totalPickedQty = oBatchPickModel.getData().totalPickedQty - Number(oDeletedItem.Quantity);
					oBatchPickModel.getData().batchPickedData.splice(Number(sPath), 1);
					break;
				}
			}
			oBatchDataModel.refresh();
			oBatchPickModel.refresh();

		},
		addSerialQty: function (contextObj) {
			var oSerialPickModel = this.getView().getModel("serialPickedData"),
				oSerialPickData = oSerialPickModel.getData().serialPickedData,
				oSerialDataModel = this.getView().getModel("serialData"),
				//	sPath = contextObj.getPath(),
				oContextDataObj = contextObj.getObject(),
				oWOModel = this.getView().getModel("WOModel").getData().WOModel,
				totalqty = 1,
				RequiredQty = Number(oWOModel.PickQty),
				isSerialAvilable = false,
				oTempObj = {};

			oSerialPickData.forEach(function (obj) {
				totalqty = totalqty + Number(obj.Quantity);
				if (obj.SerialNum === oContextDataObj.SerialNum) {
					isSerialAvilable = true;
				}
			});
			if (totalqty <= RequiredQty) {
				if (!isSerialAvilable) {
					oTempObj.Quantity = 1;
					oTempObj.SerialNum = oContextDataObj.SerialNum;
					oTempObj.Material = oContextDataObj.Material;
					oTempObj.Plant = oContextDataObj.Plant;
					oTempObj.StLoc = oContextDataObj.StLoc;
					oTempObj.EquipNo = oContextDataObj.EquipNo;
					oSerialPickModel.getData().totalPickedQty = oSerialPickModel.getData().totalPickedQty + 1;
					//oSerialPickModel.setProperty(sPath + "/Quantity", (Number(oContextDataObj.Quantity) - oTempObj.Quantity).toFixed(3));
					oSerialPickModel.getData().serialPickedData.push(oTempObj);
				} else {
					MessageBox.error("Serial number already exists in selection");
				}
			} else {
				MessageBox.error("Quantity exceeded");
			}

			oSerialPickModel.refresh();
		},
		deleteSerialPick: function (oEvent) {
			var oSerialPickModel = this.getView().getModel("serialPickedData"),
				//oSerialDataModel = this.getView().getModel("serialData"),
				//oSerialData = oBatchDataModel.getData().serialData,
				oDeletedItemContext = oEvent.getParameters().listItem.getBindingContext("serialPickedData"),
				oDeletedItem = oDeletedItemContext.getObject(),
				sPath = oDeletedItemContext.getPath().split("/")[2];
			oSerialPickModel.getData().totalPickedQty = oSerialPickModel.getData().totalPickedQty - 1;
			oSerialPickModel.getData().serialPickedData.splice(Number(sPath), 1);
			// for (var cnt = 0; cnt < oSerialData.length; cnt++) {
			// 	if (oSerialData[cnt].SerialNum === oDeletedItem.SerialNum) {
			// 	//	oSerialData[cnt].Quantity = (Number(oSerialData[cnt].Quantity) + Number(oDeletedItem.Quantity)).toFixed(3);

			// 		break;
			// 	}
			// }
			oSerialPickModel.refresh();

		},

	});

});