sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"com/timad/internalwms/utils/util",
	"sap/m/MessageToast",
	"sap/m/MessageBox",
	"sap/m/InstanceManager",
	"sap/m/Dialog"
], function (Controller, util, MessageToast, MessageBox, InstanceManager, Dialog) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.binToBin_MAT", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.timad.internalwms.view.binToBin_MAT
		 */
		onInit: function () {
			this.cnt = 0;
			// var oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			// oRouter.attachRoutePatternMatched(null, this.onRouteMatch.bind(this));
			//document.addEventListener("deviceready", jQuery.proxy(this.handlelaserscan, this), false);
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "MatModel");
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "BinModel");
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: [{
					Qty: "",
					toBin: "",
					toMat: ""
				}]
			}), "DetailModel");
			var oModel = new sap.ui.model.json.JSONModel("./model/dataBin.json");
			this.getOwnerComponent().setModel(oModel, "data");
			var obj = {
				toBin: ""
			};
			var arr = [];
			arr.push(obj);
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel(arr));
					this.getOwnerComponent().getRouter().getRoute("binToBin_MAT").attachPatternMatched(this.onRouteMatch, this);


		},

		onRouteMatch: function (oEvent) {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
			//do something
		},
		onNavBack: function (oEvent) {
			var that = this;
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				if (window.plugins) {
					if (window.plugins.intentShim) {
						window.plugins.intentShim.unregisterBroadcastReceiver();
					}
				}
			}
			that.getOwnerComponent().getRouter(that).navTo("RouteMenu");
			this.onClearPress();
			// util.navBack();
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
						if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							if (window.plugins) {
								if (window.plugins.intentShim) {
									window.plugins.intentShim.unregisterBroadcastReceiver();
								}
							}
						}
					}
				}
			});
		},
		OnDialogue_Src: function (oEvent) {
			this.matEve = oEvent.getSource().getParent().getItems()[1];
			var userData = this.getOwnerComponent().getModel("MatModel").getData().Item[0];
			var fields = [];
			fields.push({
				WRNo: userData.Warehouse,
				Plant: userData.Plant,
				stoLoc: userData.FromStorgeLctn,
				MaterialType: "",
				MatDesc: ""
			});
			var filters = new sap.ui.model.json.JSONModel({
				"filters": fields
			});
			this.getView().setModel(filters, "matFilters");

			if (!this.matDialog) {
				this.matDialog = sap.ui.xmlfragment("com.timad.internalwms.view.MatList", this);
				this.getView().addDependent(this.matDialog);
			}
			this.matDialog.open();

		},
		onMatFilClose: function () {
			this.matDialog.close();
		},
		onMatListClose: function () {
			this.matList.close();
			this.getView().byId("btnSave").setEnabled(false);

		},
		onMatSelect: function (oEvent) {
			var that = this;
			that.StoType = "";

			var index = oEvent.getSource().getSelectedContextPaths()[0].slice(7);

			var val = this.getOwnerComponent().getModel("materialList").getData().items[index];
			if (val.isBin === "1") {
				this.getView().byId("btnSave").setEnabled(true);
				this.getView().byId("toBin").setValue(val.Material);
				that.StoType = val.StoType;
				this.ToBin.setEnabled(false);
				this.ToBtn.setEnabled(false);
				//this.ToBin;
				this.fromBin.getCustomData()[1].mProperties.value = "Save";
				var oNextControl;
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[7].getFields()[
						0].getItems()[1];
				} else {
					oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[7].getFields()[
						0].getItems()[1];
				}
				util.handleScanStatus(this.ToBin, "Success", null);
				this.ToBin.setEnabled(false);
				if (sap.ui.Device.system.desktop) {
					jQuery.sap.delayedCall(500, this, function () {
						oNextControl.focus();
					});
				} else {
					jQuery.sap.delayedCall(500, this, function () {
						oNextControl.getParent().getItems()[oNextControl.getParent().getItems().length - 1].focus();
					});
				}
			} else {
				this.getView().byId("MatInput").setValue(val.ToMaterial);
				var oNextControl;
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
					oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[
						this.matEve
						.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					// 					 this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].sId == "__container2" ? this.getView()
					// 						.getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[
					// 							this.matEve
					// 							.getCustomData()[1].getValue()].getFields()[0].getItems()[1] : this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[
					// 							1].getFormElements()[
					// 							this.matEve
					// 							.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
				} else {
					oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[
						this.matEve
						.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					// 					this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].sId == "__container2" ? this.getView()
					// 						.getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[
					// 							this.matEve
					// 							.getCustomData()[1].getValue()].getFields()[0].getItems()[1] : this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[
					// 							1].getFormElements()[
					// 							this.matEve
					// 							.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
				}
				util.handleScanStatus(this.matEve, "Success", oNextControl);
			}
			this.matList.close();

		},
		onMatFilter: function () {

			var data = this.getView().getModel("matFilters").getData();

			if (data.filters[0].MaterialType == "") {
				data.filters[0].MaterialType = sap.ui.getCore().byId("MaterialType").getValue();
			}
			this.getView().getModel("matFilters").refresh();

			for (var key in data.filters[0]) {
				if (data.filters[0][key].trim() === "") {
					MessageToast.show(key + " is blank. Please fill all details");
					return;
				}
			}

			var SrcData = this.getOwnerComponent().getModel("MatModel").getData().Item;
			var WRNo = sap.ui.getCore().byId("WRNo").getValue().trim();
			var Plant = sap.ui.getCore().byId("Plant").getValue().trim();
			var stoLoc = sap.ui.getCore().byId("stoLoc").getValue().trim();
			var MaterialType = sap.ui.getCore().byId("MaterialType").getValue().trim();
			var MatDesc = sap.ui.getCore().byId("MatDesc").getValue().trim();

			var ListBind = SrcData.filter(function (res) {
				return res.Warehouse === WRNo && res.Plant === Plant && res.FromStorgeLctn === stoLoc && res.Type === MaterialType && res.ToMaTDesc
					.split(" ")[0].toUpperCase() == MatDesc.toUpperCase();
			});
			// var key=this.getView().byId("srcSelect").getSelectedIndex();
			// var ListBind=SrcData.getData().Item[key];
			this.jsondata1 = new sap.ui.model.json.JSONModel({
				"Item": ListBind
			});
			if (ListBind.length > 0) {

				sap.ui.getCore().byId("MaterialType").setValue("");

				this.matDialog.close();
				var materialArr = ListBind;
				if (materialArr.length !== 0) {
					materialArr[0].Title = "Material list";
				}
				this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
					items: materialArr
				}), "materialList");

				this.matList = sap.ui.xmlfragment("com.timad.internalwms.view.MaterialList", this);
				this.getView().addDependent(this.matList);
				this.matDialog.close();
				this.matList.open();
				// sap.ui.getCore().byId("tobin").setProperty("enabled",true);

			} else {
				MessageBox.error("Invalid Entry");
			}

		},
		onInputLiveChange: function (oEvent) {
			util.InputLiveChange(oEvent);
		},

		onSelectMatToMat: function (oEvent) {
			this.getView().byId("btnSave").setEnabled(false);
			if (this.fromBin !== undefined) {
				this.getView().byId("MatInput").setEditable(true);
				if (oEvent.getParameters().selected === true) {

					this.fromBin.getCustomData()[1].mProperties.value = "6";
					var oNextControl;
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[this.fromBin.getCustomData()[1].getValue()].getFields()[
							0].getItems()[1];

						// 						oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[
						// 							this.fromBin
						// 							.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					} else {
						oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[this.fromBin.getCustomData()[1].getValue()].getFields()[
							0].getItems()[1];

						// 						oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].sId == "__layout0" ?
						// 							this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[
						// 								this.fromBin
						// 								.getCustomData()[1].getValue()].getFields()[0].getItems()[1] : this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[
						// 								0].getFormElements()[
						// 								this.fromBin
						// 								.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					}
					var formElements;
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						formElements = this.byId("form2").getFormContainers()[0].getFormElements();

						// 						formElements = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements();
					} else {
						formElements = this.byId("form2").getFormContainers()[0].getFormElements();

						// 						this.byId("form2").findElements()[0].sId == "__container2" ? this.byId("form2").findElements()[0].getFormElements() :
						// 							this.byId("form2").findElements()[1].getFormElements();
					}
					formElements[6].getFields()[0].getItems()[1].setEnabled(true);
					formElements[6].getFields()[0].getItems()[formElements[6].getFields()[0].getItems().length - 1].setEnabled(true);
					util.handleScanStatus(formElements[6].getFields()[0].getItems()[1], "Success", oNextControl);
					formElements[6].getFields()[0].getItems()[1].setValue();

					formElements[7].getFields()[0].getItems()[1].setEnabled(false);
					formElements[7].getFields()[0].getItems()[formElements[7].getFields()[0].getItems().length - 1].setEnabled(false);
					util.handleScanStatus(formElements[7].getFields()[0].getItems()[1], "Null", null);
					formElements[7].getFields()[0].getItems()[1].setValue();

				} else {
					this.fromBin.getCustomData()[1].mProperties.value = "7";
					var oNextControl;
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[this.fromBin.getCustomData()[1].getValue()].getFields()[
							0].getItems()[1];

						// 						this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[
						// 							this.fromBin
						// 							.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					} else {
						oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[this.fromBin.getCustomData()[1].getValue()].getFields()[
							0].getItems()[1];

						// 						this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].sId == "__layout0" ?
						// 							this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[
						// 								this.fromBin
						// 								.getCustomData()[1].getValue()].getFields()[0].getItems()[1] : this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[
						// 								0].getFormElements()[
						// 								this.fromBin
						// 								.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					}
					var formElements;
					if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
						formElements = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements();
					} else {
						formElements = this.byId("form2").getFormContainers()[0].getFormElements();

						// 						formElements = this.byId("form2").findElements()[0].sId == "__container2" ? this.byId("form2").findElements()[0].getFormElements() :
						// 							this.byId("form2").findElements()[1].getFormElements();
					}
					formElements[7].getFields()[0].getItems()[1].setEnabled(true);
					formElements[7].getFields()[0].getItems()[formElements[7].getFields()[0].getItems().length - 1].setEnabled(true);
					util.handleScanStatus(formElements[7].getFields()[0].getItems()[1], "Success", oNextControl);
					formElements[7].getFields()[0].getItems()[1].setValue();

					formElements[6].getFields()[0].getItems()[1].setEnabled(false);
					formElements[6].getFields()[0].getItems()[formElements[6].getFields()[0].getItems().length - 1].setEnabled(false);
					util.handleScanStatus(formElements[6].getFields()[0].getItems()[1], "Null", null);
					formElements[6].getFields()[0].getItems()[1].setValue();

					//             		this.fromBin.getCustomData()[1].mProperties.value = "7";
					//             		var oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[
					// 				this.fromBin
					// 				.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
					// 			util.handleScanStatus(this.fromBin, "Success", oNextControl);
				}
			} else {
				this.getView().byId("MatInput").setEditable(false);
			}

			if (oEvent.getParameters().selected === true) {
				this.getView().byId("MatInput").setProperty("enabled", true);
				//	this.getView().byId("fromBin").getCustomData()[1].mProperties.value = "6";
				// this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[oControl.getCustomData()[1].setValue()]
				this.getView().byId("feTomaterial").setVisible(true);
			} else {
				//	this.getView().byId("fromBin").getCustomData()[1].mProperties.value = "7";
				this.getView().byId("feTomaterial").setVisible(false);
			}
		},

		onValidateData: function (oEvent) {
			var oDialog = util.showLoader();
			var fromCheck = true;
			var toMatCheck = this.getView().byId("matCheck").getSelected();
			var oControl = oEvent.getSource().getParent().getItems()[1];
			if (oControl.sId.split("--")[1] === "toBin") {
				var object = this.getOwnerComponent().getModel("MatModel").getData().Item;
				var matObj = this.getOwnerComponent().getModel("MatModel").getData().Item[0];
				if (oControl.getValue() === matObj.SourceBin && toMatCheck === false) {
					util.showErrorDialog("alert", "From bin and To bin cannot be same", null, null, null, "Alert");
					//MessageBox.show("From bin and To bin cannot be same"); 
					fromCheck = false;
				} else {
					fromCheck = true;
				}

			}

			if (toMatCheck) {
				fromCheck = true;
			}
			if (fromCheck === true) {
				var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
				//var oNextControl = this.getView().byId();
				//if("Success"){
				//if (oEvent.getParameters().query) {
				if (oControl.getValue() !== "") {

					if (oControl.getCustomData()[2]) {
						// 						oDialog.open();
						var url, filters = [];
						if (oControl.getCustomData()[2].getValue().indexOf("/") !== -1) {
							var stemp = oControl.getCustomData()[2].getValue().split("/")[1];
							var atemp = stemp.split(",");

							for (var i = 0; i < atemp.length; i++) {
								if (i === 0) {
									filters.push(new sap.ui.model.Filter(atemp[i], "EQ", oControl.getValue()));
								} else {
									switch (atemp[i]) {
									case "Material":
										filters.push(
											new sap.ui.model.Filter(
												atemp[i], "EQ", this.getOwnerComponent().getModel("MatModel").getData().Item[0].Material
											));
										break;
									case "StoBin":
										filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getView().getModel('MatModel').getData().selectedListItem.StoBin));
										break;
									case "StorageType":
										filters.push(new sap.ui.model.Filter(atemp[i], "GT", 0));
										break;
									case "WhNo":
										filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getOwnerComponent().getModel("MatModel").getData().Item[0].Warehouse));
										break;
									case "Plant":
										filters.push(new sap.ui.model.Filter(atemp[i], "EQ", this.getOwnerComponent().getModel("MatModel").getData().Item[0].Plant));
										break;
									}
								}
							}

						}
						// url = "/" + oControl.getCustomData()[2].getValue().split("/")[0];
						// oDialog.close();
						if (object.length > 0) {
							if (oControl.getCustomData()[2].getValue().split("/")[2] === "Bin") {
								// var status = this.bindBin(oResponse.results);
								// if (status === "fail") {
								// 	oDialog.close();
								// 	util.handleScanStatus(oControl, "Error", null);
								// 	if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								// 		navigator.vibrate([200, 100, 200]);
								// 	}
								// 	var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
								// 	var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " does not exist";
								// 	util.showErrorDialog("error", sText, null, null, null, title);
								// 	util.setBorderColor(oControl, "Error");
								// 	oDialog.close();
								// 	return;
								// }
							}
							oControl.setEnabled(false);
							oButton.setEnabled(false);

							util.setBorderColor(oControl, "None");
							util.setBorderColor(oControl, "Success");
							var SrcData = this.getOwnerComponent().getModel("MatModel").getData().Item;
							var value = this.getView().byId("toBin").getValue();
							var ListBind = SrcData.filter(function (res) {
								return res.DestinationBin === value;
							});
							// var key=this.getView().byId("srcSelect").getSelectedIndex();
							// var ListBind=SrcData.getData().Item[key];
							this.jsondata1 = new sap.ui.model.json.JSONModel({
								"Item": ListBind
							});
							if (ListBind.length > 0) {
								util.handleScanStatus(oControl, "Success", null);
								// this.getView().setModel(this.jsondata1 , "dataList");
								this.getView().byId("btnSave").setProperty("enabled", true);
							} else {
								oControl.setEnabled(true);
								oButton.setEnabled(true);
								sap.m.MessageBox.error(oControl.getValue() + " Bin does not exist");
								// oDialog.close();
								util.handleScanStatus(oControl, "Error", null);
								util.setBorderColor(oControl, "Error");
							}
							// if (oControl.getCustomData()[2].getValue().split("/")[2] === "Material") {
							// 	this.toMaterial = matObj.Material;
							// }
							// if (oControl.getCustomData()[2].getValue().split("/")[2] === "To Bin") {
							// 	this.getOwnerComponent().getModel("DetailModel").getData().items[0].DesType = matObj.StoType;
							// }
							// if (oControl.getCustomData()[1].getValue() === "Save") {
							// 	util.handleScanStatus(oControl, "Success", null);
							// 	var field = "StoType";
							// 	var listData = [...new Map(oResponse.results.map(item => [item[field], item])).values()];
							// 	var mainData = listData.filter(function (item) {
							// 		return item.Material = item.StoBin, item.MatDesc = item.StoType, item.isBin = "1", item.Title = "To Bin";
							// 	});
							// 	this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
							// 		items: mainData
							// 	}), "materialList");

							// 	this.matList = sap.ui.xmlfragment("com.drl.wms.DRLWMS.view.Fragment.matList", this);
							// 	this.getView().addDependent(this.matList);

							// 	this.matList.open();
							// 	//this.getView().byId("btnSave").setEnabled(true);
							// }
							// if (oControl.getCustomData()[1].getValue() === "null") {
							// 	return;
							// } 

							// 	if (oControl.sId.split("--")[1] === "toBin") {
							// 		oControl.setEnabled(true);
							// 		oButton.setEnabled(true);
							// 		this.ToBin = oControl;
							// 		this.ToBtn = oButton;
							// 	} else {

							// 		var oNextControl;
							// 		if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
							// 			oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[
							// 				oControl
							// 				.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
							// 		} else {
							// 			oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[
							// 				oControl
							// 				.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
							// 		}
							// 		util.handleScanStatus(oControl, "Success", oNextControl);
							// 		if (sap.ui.Device.system.desktop) {
							// 			jQuery.sap.delayedCall(500, this, function () {
							// 				oNextControl.focus();
							// 			});
							// 		} else {
							// 			jQuery.sap.delayedCall(500, this, function () {
							// 				oNextControl.getParent().getItems()[oNextControl.getParent().getItems().length - 1].focus();
							// 			});
							// 		}
							// 	}
							// }
						} else {
							util.handleScanStatus(oControl, "Error", null);
							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								navigator.vibrate([200, 100, 200]);
							}
							var title = oControl.getCustomData()[2].getValue().split("/")[2] + " :" + oControl.getValue();
							var sText = oControl.getCustomData()[2].getValue().split("/")[2] + " entered is not correct";
							util.showErrorDialog("error", sText, null, null, null, title);
							util.setBorderColor(oControl, "Error");
						}

					} else {
						if (oControl.getCustomData()[1].getValue() === "Save") {
							util.handleScanStatus(oControl, "Success", null);
							this.getView().byId("btnSave").setEnabled(true);
						} else {
							var oNextControl;
							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[oControl
									.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
							} else {
								oNextControl = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[oControl
									.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
							}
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
						//}
					}
				} else {
					oDialog.close();
				}
			}
		},

		onSUValidate: function (oEvent) {
			if (oEvent.getParameters("clearButtonPressed").clearButtonPressed == false || oEvent.getParameters().id.split("-")[2] == "BinBtn" ||
				oEvent.getParameters().id.split("--")[1] == "srcSelect") {
				this.Flag = false;
				var oDialog = util.showLoader();

				var oControl = oEvent.getSource().getParent().getItems()[1];
				//	if (oControl.sId.split("--")[1] === "fromBin") {
				this.fromBin = oControl;
				this.FromEvent = oEvent;
				if (this.getView().byId("matCheck").getSelected()) {
					this.fromBin.getCustomData()[1].mProperties.value = "6";
				} else {
					this.fromBin.getCustomData()[1].mProperties.value = "7";
				}
				var SrcData = this.getOwnerComponent().getModel("data").getData().Item;
				var value = this.getView().byId("srcSelect").getValue();
				var ListBind = SrcData.filter(function (res) {
					return res.SU === value;
				});
				if (ListBind.length == 0) {
					sap.m.MessageBox.error(value + " Material does not exist");

				}
				if (ListBind[0].SourceBin == "" && ListBind[0].AvailableStock == "") {
					var model = this.getOwnerComponent().getModel().getData();
					ListBind[0].SourceBin = model[0].toBin;
					ListBind[0].AvailableStock = "100";
				}
				// var key=this.getView().byId("srcSelect").getSelectedIndex();
				// var ListBind=SrcData.getData().Item[key];
				this.jsondata1 = new sap.ui.model.json.JSONModel({
					"Item": ListBind
				});
				if (ListBind.length > 0) {
					this.getOwnerComponent().setModel(this.jsondata1, "MatModel");
					if (oControl.getValue().trim()) {
						// oDialog.open();
						var oButton = oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1];
						// oDialog.close();
						if (ListBind.length > 0) {
							oControl.setEnabled(false);
							oButton.setEnabled(false);
							util.setBorderColor(oControl, "None");
							util.setBorderColor(oControl, "Success");
							// this.bindMaterial(oResponse.results);
							var oNextControl;
							if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
								oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[oControl.getCustomData()[1].getValue()].getFields()[
									0].getItems()[1];

								// 								this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[
								// 									oControl.getCustomData()[1].getValue()].getFields()[0].getItems()[1];
							} else {
								oNextControl = this.byId("form2").getFormContainers()[0].getFormElements()[oControl.getCustomData()[1].getValue()].getFields()[
									0].getItems()[1];

								// 								 this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].sId == "__layout0" ? this.getView()
								// 									.getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements()[oControl.getCustomData()[1].getValue()].getFields()[
								// 										0].getItems()[1] : this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements()[
							}
							this.getView().byId("MatInput").setEditable(true);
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
						oDialog.close();
						oEvent.getSource().getParent().getItems()[1].setValue("");
						oEvent.getSource().getParent().getItems()[1].getDomRef().children[0].children[0].value = "";
						oEvent.getSource().getParent().getItems()[2].setEnabled(false);
					}

				} else {
					MessageBox.alert("Invalid Entry");
					util.handleScanStatus(oControl, "Error", null);
					util.setBorderColor(oControl, "Error");
				}
				//	}
			}

		},

		bindMaterial: function (result) {
			this.getOwnerComponent().getModel("MatModel").setData({
				items: result
			});
			this.getOwnerComponent().getModel("MatModel").refresh();
		},

		bindBin: function (result) {
			result[0].toBin = "";
			var SUBin = this.getOwnerComponent().getModel("MatModel").getData().items[0].StorageBin;
			if (result[0].StoBin === SUBin) {
				this.getOwnerComponent().getModel("BinModel").setData({
					items: result[0]
				});
				this.getOwnerComponent().getModel("BinModel").refresh();
			} else {
				return "fail";
			}
		},

		setArrow: function (oIconTab) {
			var formElements;
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				formElements = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[1].getFormElements();
			} else {
				formElements = this.getView().getContent()[0].getPages()[0].getContent()[1].findElements()[0].getFormElements();
			}
			for (var j = 0; j < formElements.length; j++) {
				var id = formElements[j].getFields()[0].getItems()[1].getId();
				if (id.indexOf("text") === -1) {
					formElements[j].getFields()[0].getItems()[0].setSrc("sap-icon://arrow-right");
					break;
				}
			}
		},

		onClearPress: function () {
			if (this.Flag == false) {
				var toBin = this.getView().byId("fromBin").getValue();
				var obj = {
					toBin: toBin
				};
				var arr = [];
				arr.push(obj);
				this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel(arr));
			}
			var formElement = this.getView().getContent()[0].getPages()[0].getContent()[0].getContent()[1];
			formElement.getItems()[1].setEnabled(true);
			formElement.getItems()[formElement.getItems().length - 1].setEnabled(true);
			util.handleScanStatus(formElement.getItems()[1], "Scan", null);
			formElement.getItems()[1].setValue();
			var formElements;
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				formElements = this.byId("form2").getFormContainers()[0].getFormElements();
			} else {
				formElements = this.byId("form2").getFormContainers()[0].getFormElements();
				// 				 this.byId("form2").findElements()[0].sId == "__container2" ? this.byId("form2").findElements()[0].getFormElements() :
				// 					this.byId("form2").findElements()[1].getFormElements();
			}
			for (var i = 0; i < formElements.length; i++) {
				if (formElements[i].getFields()[0].getItems()[1].getCustomData().length !== 0) {
					formElements[i].getFields()[0].getItems()[1].setEnabled(false);
					formElements[i].getFields()[0].getItems()[formElements[i].getFields()[0].getItems().length - 1].setEnabled(false);
					util.handleScanStatus(formElements[i].getFields()[0].getItems()[1], "Null", null);
					formElements[i].getFields()[0].getItems()[1].setValue();
				}
			}
			for (var i in this.getOwnerComponent().getModel("MatModel").getData().Item) {
				this.getOwnerComponent().getModel("MatModel").getData().Item.splice(i);
			}
			this.getOwnerComponent().getModel("MatModel").refresh();

			this.getView().byId("fromBin").getCustomData()[1].mProperties.value = "7";
			this.getView().byId("matCheck").setSelected(false);
			this.getView().byId("btnSave").setEnabled(false);
			this.getView().byId("feTomaterial").setVisible(false);
			this.SUScan = false;
			this.fromBin = undefined;
			var SUForm = this.getView().getContent()[0].getPages()[0].getContent()[0].getContent();
			SUForm[1].mAggregations.items[2].setEnabled(false);
			SUForm[1].mAggregations.items[1].setValue("");
		},
		onSave: function () {
			this.Flag = true;
			var To = this.getOwnerComponent().getModel("MatModel").getData().Item[0];
			var TO = 30000000001 + this.cnt;
			sap.ui.getCore().TO = Number(sap.ui.getCore().TO) + 1;
			this.cnt++;

			var toBin = this.getView().byId("toBin").getValue();
			var binmodel = this.getOwnerComponent().getModel().getData();
			binmodel[0].toBin = toBin;
			this.getOwnerComponent().getModel().refresh();

			// var obj = {
			// 	toBin: toBin
			// };
			// var arr = [];
			// arr.push(obj);
			// this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel(arr));
			var model = this.getOwnerComponent().getModel("data").getData().Item;
			for (var i in model) {
				if (model[i].SU == this.byId("SimpleFormChange354").getContent()[1].getItems()[1].getValue()) {
					var tmp = model[i].SourceBin;
					model[i].SourceBin = model[i].DestinationBin;
					model[i].DestinationBin = tmp;
					// model[i].SourceBin=this.getView().getContent()[0].getPages()[0].getContent()[1].getFormContainers()[0].getFormElements()[7].getFields()[0].getItems()[1].getValue();
					if (this.byId("matCheck").getSelected() == true) {
						var Material = model[i].Material,
							MaterialDesc = model[i].MaterialDesc;
						model[i].Material = model[i].ToMaterial;
						model[i].MaterialDesc = model[i].ToMaTDesc;
						model[i].ToMaterial = Material;
						model[i].ToMaTDesc = MaterialDesc;

					}

				}
			}
			this.getOwnerComponent().getModel("data").refresh();
			if (this.byId("matCheck").getSelected() == true) {
				sap.ui.getCore().MatDoc = Number(sap.ui.getCore().MatDoc) + 1;
				// var vmsg = "";
				// vmsg=""+sap.ui.getCore().TO + " TO has been created " + "\n " + sap.ui.getCore().MatDoc=Number + " MatDoc has been created";
				var vmsg = sap.ui.getCore().TO + " " + "TO has been created " + "\n" + sap.ui.getCore().MatDoc + " " +
					"MatDoc has been created ";
				util.showErrorDialog("success", vmsg, null, function () {

				});
			} else {
				MessageBox.success("Transfer order No" + "  " + sap.ui.getCore().TO + "  " + "Confirmed");

			}
			this.onClearPress();

		},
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
	
		handleScannedBarcode: function (scannedValue) {
			//if any dialog open then close it.
			InstanceManager.getOpenDialogs().forEach(function (f) {
				f.close();
			});
			var SUForm = this.getView().getContent()[0].getPages()[0].getContent()[0].getContent();

			if (SUForm[1].mAggregations.items[1].getEnabled()) {
				SUForm[1].mAggregations.items[1].setValue(scannedValue).fireSearch();
				// SUForm[1].mAggregations.items[2].setEnabled(true);
				return;

			}
			if (this.getView().getContent()[0].getPages()[0].getContent()[1].getFormContainers()[0].getFormElements()[7].getFields()[0].getItems()[
					1].getEnabled() == true) {
				this.getView().getContent()[0].getPages()[0].getContent()[1].getFormContainers()[0].getFormElements()[7].getFields()[0].getItems()[
					1].setValue(scannedValue).fireSearch();

				return;
			}

		}

		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.timad.internalwms.view.binToBin_MAT
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.timad.internalwms.view.binToBin_MAT
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.timad.internalwms.view.binToBin_MAT
		 */
		//	onExit: function() {
		//
		//	}

	});

});