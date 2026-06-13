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

	return Controller.extend("com.crave.bristlecone.controller.GRMultplePOList", {
		Formatter: Formatter,
		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRMultplePOList
		 */
		onInit: function () {
			this.getView().addStyleClass("sapUiSizeCompact");
			this.getView().addEventDelegate({
				onBeforeShow: function () {
					this.bindListItem();
				}
			}, this);
			this.getOwnerComponent().getRouter().getRoute("GRMultplePOList").attachPatternMatched(this.onRouteMatched, this);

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
		onRouteMatched: function () {

			sap.ui.getCore().PoDeliveryNote = "";
			sap.ui.getCore().PoComment = "";

		},
		onNav: function () {
			this.getOwnerComponent().getRouter(this).navTo("Good_Receipt");
		},
			onMultiPoBar: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.split("/")[0];
						view.byId("SEARCHFIELD_MultiPo").setValue(res);
						sap.ui.getCore().multiPoListThis.onSearch();
						res = "";
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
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
			var list = that.getView().byId("idListPo");
			var oModel = new sap.ui.model.json.JSONModel();
			oModel.setData({
				modelData: data
			});
			//oModel.setSizeLimit(sap.ui.getCore().Search_Result.length);
			list.setModel(oModel, "modelData");
			this.getView().byId("SEARCHFIELD_MultiPo").focus(true);

		},
		onSearch: function (oEvent) {
			var searchString;

			if (oEvent === undefined) {
				searchString = this.byId("SEARCHFIELD_MultiPo").getValue();
			} else {
				searchString = oEvent.mParameters.newValue;
			}
			if (searchString && searchString.length > 0) {
				var binding = this.getView().byId("idListPo").getBinding("items");
				if (!searchString) {
					binding.filter([]);
				} else {
					binding.filter([new sap.ui.model.Filter([
						new sap.ui.model.Filter("PoNumber", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("VendorName", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("OpenQuantity", sap.ui.model.FilterOperator.Contains, searchString)
					], false)]);
				}
			} else {
				binding = this.getView().byId("idListPo").getBinding("items");
				if (!searchString) {
					binding.filter([]);
				}
			}
		},
		onPressList: function (oEvent) {
			var that = this;
			var item = oEvent.getParameter("listItem") || oEvent.getSource();
			var path = item.getBindingContext("modelData").getPath();
			sap.ui.getCore().poIndex = path.slice(11);
			sap.ui.getCore().selectedListData = that.getView().byId("idListPo").getModel("modelData").getProperty(path);
			sap.ui.getCore().Items = sap.ui.getCore().selectedListData.items;
			sap.ui.getCore().data = [];
			sap.ui.getCore().data.push(sap.ui.getCore().selectedListData);
			var Detail = new JSONModel({
				Detail: sap.ui.getCore().data
			});
			that.getOwnerComponent().setModel(Detail, "listDetailModel");
			var selectedPo = sap.ui.getCore().selectedListData.PoNumber;
			sap.ui.getCore().selectedPoNum = selectedPo;
			var oDialog = new Dialog({
				title: "Confirmation",
				type: sap.m.DialogType.Message,
				content: [
					new Text({
						text: "PO Number",
						width: "40%"
					}).addStyleClass("sapUiSmallMarginBegin"),
					new Text({
						text: selectedPo,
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
								visible: false,
								items: [
									new Button({
										icon: "sap-icon://bar-code",
										press: function () {
											var retSrch = sap.ui.getCore().byId("idDeliveryNote");
										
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
					new TextArea("idPoComment", {
						width: "90%",
						value: "",
						maxLength: 25,
						placeholder: "Comment"
					}).addStyleClass("sapUiSmallMarginBegin")
				],
				beginButton: new Button({
					text: "Ok",
					press: function () {
						sap.ui.getCore().PoDeliveryNote = sap.ui.getCore().byId("idDeliveryNote").getValue();
						sap.ui.getCore().PoComment = sap.ui.getCore().byId("idPoComment").getValue();
						oDialog.close();
						oDialog.destroy(true);
						
						sap.ui.core.UIComponent.getRouterFor(that).navTo("GRPOItemDetails");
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
			if (sap.ui.getCore().laserScan) {
				sap.ui.getCore().MPL_laserValue = barcode;
				var retSrch = sap.ui.getCore().byId("SEARCHFIELD_MultiPo").getValue();
				if (retSrch === "") {
					sap.ui.getCore().byId("SEARCHFIELD_MultiPo").setValue(sap.ui.getCore().MPL_laserValue);
					sap.ui.getCore().multiPoListThis.onSearch();
				}
			} else {
				sap.ui.getCore().IBPoSearchThis.showAlert("Please select laser mode laser scan");
			}
		},
		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.crave.bristlecone.view.GRMultplePOList
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRMultplePOList
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRMultplePOList
		 */
		//	onExit: function() {
		//
		//	}

	});

});