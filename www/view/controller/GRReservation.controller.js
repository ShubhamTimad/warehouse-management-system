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

	return Controller.extend("com.crave.bristlecone.controller.GRReservation", {
		Formatter: Formatter,
		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRReservation
		 */
		onInit: function () {
			this.getOwnerComponent().getRouter().getRoute("GRReservation").attachPatternMatched(this.onRouteMatched, this);
			this.getView().addEventDelegate({
				onBeforeShow: function () {
					this.bindListItem();
				}
			}, this);
		},
			oResBar: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.replace(/(\r\n|\n|\r)/gm, "");
						view.byId("SEARCHFIELD_RES").setValue(res);
						sap.ui.getCore().RESListThis.onSearch();
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
			onLogout:function(){
		var that=this;
			sap.m.MessageBox.show("Are you sure you want to logout.", {
					title: "Logout",
				
					actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
					onClose: function (oAction) {
						if (oAction == "OK") {
							that.getOwnerComponent().getRouter(that).navTo("RouteMenu");

						}
					}
				});
		},
		onNav: function () {
			this.getOwnerComponent().getRouter(this).navTo("Good_Receipt");
		},
		onRouteMatched: function () {
			var that = this;
			// sap.ui.getCore().oMyCurrentView = "Reservation";
			var data = that.getOwnerComponent().getModel("VendorModel").getData().Reservation1;
			var Reservation1 = new JSONModel({
				Reservation1: sap.ui.getCore().ResFilterData
			});
			that.getView().setModel(Reservation1, "ReservationList");
			this.getView().byId("SEARCHFIELD_RES").setValue("");
			if (!sap.ui.getCore().RESListFlag || sap.ui.getCore().IBPSrchFlag) {
				sap.ui.getCore().IBPSrchFlag = false;
				this.bindListItem();
			}
		},
		onSearch: function (oEvent) {
			var searchString;

			if (oEvent === undefined) {
				searchString = sap.ui.getCore().byId("SEARCHFIELD_RES").getValue();
			} else {
				searchString = oEvent.mParameters.newValue;
			}
			if (searchString && searchString.length > 0) {
				var binding = this.getView().byId("idListRES").getBinding("items");
				if (!searchString) {
					binding.filter([]);
				} else {
					binding.filter([new sap.ui.model.Filter([
						new sap.ui.model.Filter("ReserveNo", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("Order", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("ItemNo", sap.ui.model.FilterOperator.Contains, searchString)
					], false)]);
				}
			} else {
				binding = this.getView().byId("idListRES").getBinding("items");
				if (!searchString) {
					binding.filter([]);
				}
			}
		},
		bindListItem: function () {
			var that = this;
			var data = sap.ui.getCore().ResFilterData;
			for (var i = 0; i < sap.ui.getCore().ResFilterData.length; i++) {
				if (sap.ui.getCore().ResFilterData[i].items.length === 0) {
					sap.ui.getCore().ResFilterData.splice(i, 1);
				}
			}
			var data = sap.ui.getCore().ResFilterData;
			var list = that.getView().byId("idPnlRESList");

			var oModel = new sap.ui.model.json.JSONModel();
			oModel.setData({
				modelData: data
			});
			list.setModel(oModel);
			this.getView().byId("SEARCHFIELD_RES").setValue("");
		},
		onPressList: function (oEvent) {
			var that = this;
			var item = oEvent.getParameter("listItem") || oEvent.getSource();
			var path = item.getBindingContext().getPath();
			var index = oEvent.getSource().oBindingContexts.undefined.sPath.slice(11);
			sap.ui.getCore().resIndex = index;
			sap.ui.getCore().header = that.getView().getModel("ReservationList").getData().Reservation1[index];
			sap.ui.getCore().inBoundItem = that.getView().getModel("ReservationList").getData().Reservation1[index].items;
			var selectedOrder = item.getModel().getProperty(path);
			sap.ui.getCore().selectedResData = selectedOrder;
			sap.ui.getCore().selectedResNum = selectedOrder.ReserveNo;
			sap.ui.getCore().selectedPlant = selectedOrder.Plant;

			var oDialog = new Dialog({
				title: "Confirmation",
				type: sap.m.DialogType.Message,
				content: new sap.m.HBox({
					items: [new sap.m.VBox({
						width: "100%",
						items: [new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: "Res Num"
									}).addStyleClass("sapUiSmallMarginBegin")
								}), new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: sap.ui.getCore().selectedResNum
									})
								})]
							}),
							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: "Delivery Note"
									}).addStyleClass("sapUiSmallMarginBegin")
								}), new sap.m.VBox({
									width: "50%",
									items: new sap.m.HBox({
										width: "100%",
										items: [new Button({
											width: "10%",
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
										}), new Input("idDeliveryNote", {
											width: "90%",
											value: ""
										})]
									})
								})]
							}),
							new sap.m.HBox({
								width: "100%",
								items: new TextArea("ReshdrTxt", {
									width: "23rem",
									value: "",
									placeholder: "Header Text"
								}).addStyleClass("sapUiSmallMarginBegin")

							})
						]
					})]
				}),
				beginButton: new Button({
					text: "Ok",
					press: function () {
						sap.ui.getCore().ResDeliveryNote = sap.ui.getCore().byId("idDeliveryNote").getValue();
						sap.ui.getCore().ResHdrTxt = sap.ui.getCore().byId("ReshdrTxt").getValue();
						oDialog.close();
						oDialog.destroy(true);
						sap.ui.getCore().RESListItmFlag = true;
						sap.ui.getCore().NavToRESItemFrom = "Reservation";
						sap.ui.core.UIComponent.getRouterFor(that).navTo("GRReservationItem");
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
		///////////////////////////////////////////////////////////////////////////////////////////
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
			sap.ui.getCore().MPL_laserValue = barcode;
			var retSrch = sap.ui.getCore().byId("SEARCHFIELD_RES").getValue();

			if (retSrch === "") {
				that.getView().byId("SEARCHFIELD_RES").setValue(sap.ui.getCore().MPL_laserValue);
				sap.ui.getCore().RESListThis.onSearch();
				sap.ui.getCore().RESListThis_laser.setValue("");
			} else {
				sap.ui.getCore().RESListThis_laser.setValue("");
			}
		},
			/**
			 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
			 * (NOT before the first rendering! onInit() is used for that one!).
			 * @memberOf com.crave.bristlecone.view.GRReservation
			 */
			//	onBeforeRendering: function() {
			//
			//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRReservation
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRReservation
		 */
		//	onExit: function() {
		//
		//	}

	});

});