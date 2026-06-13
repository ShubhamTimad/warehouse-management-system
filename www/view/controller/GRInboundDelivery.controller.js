sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/m/MessageBox",
	"sap/m/Dialog",
	"sap/m/Button",
	"sap/m/Text",
	"sap/m/TextArea",
	"sap/m/Input",
	"com/crave/bristlecone/utils/Formatter"

], function (Controller, JSONModel, MessageBox, Dialog, Button, Text, TextArea, Input, Formatter) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GRInboundDelivery", {
		Formatter: Formatter,
		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRInboundDelivery
		 */
		onInit: function () {
			this.getOwnerComponent().getRouter().getRoute("GRInboundDelivery").attachPatternMatched(this.onRouteMatched, this);
			this.getView().addEventDelegate({
				onBeforeShow: function () {
					this.bindListItem();
				}
			}, this);
		},
		onInbDelBar: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.replace(/(\r\n|\n|\r)/gm, "");
						view.byId("SEARCHFIELD_InbDel").setValue(res);
						sap.ui.getCore().InbDelThis.onSearch();
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		onNav: function () {
			if (window.plugins.intentShim) {
				window.plugins.intentShim.unregisterBroadcastReceiver();
			}
			this.getOwnerComponent().getRouter(this).navTo("Good_Receipt");
		},
		onLogout: function () {
			var that = this;
			sap.m.MessageBox.show("Are you sure you want to logout.", {
				title: "Logout",

				actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
				onClose: function (oAction) {
					if (oAction == "OK") {
						that.getOwnerComponent().getRouter(that).navTo("RouteMenu");
					if (window.plugins.intentShim) {
                    window.plugins.intentShim.unregisterBroadcastReceiver();
                }
					}
				}
			});
			
		},
		onRouteMatched: function () {
			var that = this;
			var data = that.getOwnerComponent().getModel("VendorModel").getData().TfirstList;
			var TfirstList = new JSONModel({
				TfirstList: sap.ui.getCore().TfirstList
			});
			that.getView().setModel(TfirstList, "inBoundDelivery");
			this.getView().byId("SEARCHFIELD_InbDel").setValue("");
			sap.ui.getCore().DelDeliveryNote = "";
			sap.ui.getCore().DelHedrText = "";
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
		},
		onSearch: function (oEvent) {
			var searchString;
			if (oEvent === undefined) {
				searchString = this.byId("SEARCHFIELD_InbDel").getValue();
			} else {
				searchString = oEvent.mParameters.newValue;
			}

			if (searchString && searchString.length > 0) {
				var binding = this.getView().byId("idListInbDel").getBinding("items");
				if (!searchString) {
					binding.filter([]);
				} else {
					binding.filter([new sap.ui.model.Filter([
						new sap.ui.model.Filter("PoNumber", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("VendorName", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("Delivery", sap.ui.model.FilterOperator.Contains, searchString)
					], false)]);
				}
			} else {
				binding = this.getView().byId("idListInbDel").getBinding("items");
				if (!searchString) {
					binding.filter([]);
				}
			}
		},

		bindListItem: function () {
			var that = this;
			var data = sap.ui.getCore().TfirstList;
			for (var i = 0; i < sap.ui.getCore().TfirstList.length; i++) {
				if (sap.ui.getCore().TfirstList[i].items.length === 0) {
					sap.ui.getCore().TfirstList.splice(i, 1);
				}
			}
			var data = sap.ui.getCore().ResFilterData;
			var list = that.getView().byId("idListInbDel");
			var oModel = new sap.ui.model.json.JSONModel();
			oModel.setData({
				modelData: data
			});

			//oModel.setSizeLimit(sap.ui.getCore().Search_Result_InbDel.length);
			list.setModel(oModel);
			this.getView().byId("SEARCHFIELD_InbDel").setValue("");
		},

		onPressList: function (oEvent) {

			var that = this;
			var item = oEvent.getParameter("listItem") || oEvent.getSource();
			var path = oEvent.getSource().oBindingContexts.inBoundDelivery.sPath.slice(12);
			sap.ui.getCore().inboundIndex = path;
			sap.ui.getCore().header = that.getView().byId("idListInbDel").getModel("inBoundDelivery").getData().TfirstList[path];
			sap.ui.getCore().inBoundItem = that.getView().byId("idListInbDel").getModel("inBoundDelivery").getData().TfirstList[path].items;
			var inBoundItems = new JSONModel({
				inBoundItems: sap.ui.getCore().inBoundItem
			});
			this.getOwnerComponent().setModel(inBoundItems, "inBoundItems");
			// sap.ui.core.UIComponent.getRouterFor(this).navTo("InboundDeliveryItem", {});
			var path = oEvent.getSource().oBindingContexts.inBoundDelivery.sPath;
			sap.ui.getCore().selectedListData = that.getView().byId("idListInbDel").getModel("inBoundDelivery").getProperty(path);
			var selectedInbDel = sap.ui.getCore().selectedListData.Delivery;
			sap.ui.getCore().selectedInbDelNum = selectedInbDel;
			var oDialog = new Dialog({
				title: "Confirmation",
				type: sap.m.DialogType.Message,
				content: [
					new Text({
						text: "Inbound Delivery",
						width: "40%"
					}).addStyleClass("sapUiSmallMarginBegin"),
					new Text({
						text: selectedInbDel,
						width: "50%"
					}),
					new sap.m.HBox({
						items: [
							new sap.m.VBox({
								width: "40%",
								items: [
									new Text({
										text: "Delivery Note"
									}).addStyleClass("sapUiSmallMarginBegin")
								]
							}),
							new sap.m.HBox({
								width: "50%",
								items: [
									new Button({
										icon: "sap-icon://bar-code",
										press: function () {
											var retSrch = sap.ui.getCore().byId("idDeliveryNote");
											if (sap.ui.Device.system.phone) {
												cordova.plugins.barcodeScanner.scan(function (result) {
													var res = result.text;
													if (res !== null) {
														res = res.replace(/(\r\n|\n|\r)/gm, "");
														retSrch.setValue(res);
													}
												});
											} else {
												MessageBox.alert("Barcode Scanner is only for Mobile Device.");
											}

										}
									}),
									new Input("idDeliveryNote", {
										value: "",
										maxLength: 25
									})
								]
							})
						]
					}),
					new TextArea("idHedrText", {
						width: "90%",
						value: "",
						placeholder: "Header Text"
					}).addStyleClass("sapUiSmallMarginBegin")
				],
				beginButton: new Button({
					text: "Ok",
					press: function () {
						sap.ui.getCore().DelDeliveryNote = sap.ui.getCore().byId("idDeliveryNote").getValue();
						sap.ui.getCore().DelHedrText = sap.ui.getCore().byId("idHedrText").getValue();
						oDialog.close();
						oDialog.destroy(true);
						sap.ui.getCore().InbDelItmFlag = true;
						sap.ui.getCore().NavToInbDelItmFrom = "InboundDelivery";
						sap.ui.core.UIComponent.getRouterFor(that).navTo("GRInboundDeliveryItem");

					}
				}),
				endButton: new Button({
					text: "Cancel",
					press: function () {
						oDialog.close();
						oDialog.destroy(true);
					}
				})
			});
			oDialog.open();
		},
		showAlert: function (msg) {
			var bCompact = !!this.getView().$().closest(".sapUiSizeCompact").length;
			MessageBox.alert(
				msg, {
					styleClass: bCompact ? "sapUiSizeCompact" : ""
				}
			);
		},
			scanerFunction: function () {
			try {
				if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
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
									this.getlaserBarcodeValue(oResult);
								}
							}.bind(this));
					}
				}
			} catch (e) {
				console.log(e);
			}
		},
		
		getlaserBarcodeValue: function (barcode) {
			var that = this;
			sap.ui.getCore().ID_laserValue = barcode;
			var retSrch = that.getView().byId("SEARCHFIELD_InbDel").getValue();
			if (retSrch === "") {
				that.getView().byId("SEARCHFIELD_InbDel").setValue(sap.ui.getCore().ID_laserValue);
				sap.ui.getCore().InbDelThis.onSearch();
				sap.ui.getCore().InbDelThis_laser.setValue("");
			} else {
				sap.ui.getCore().InbDelThis_laser.setValue("");
			}
		},

		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.crave.bristlecone.view.GRInboundDelivery
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRInboundDelivery
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRInboundDelivery
		 */
		//	onExit: function() {
		//
		//	}

	});

});