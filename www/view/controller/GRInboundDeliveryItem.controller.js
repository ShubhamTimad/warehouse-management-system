sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/json/JSONModel",
	"sap/m/MessageBox",
	"sap/m/Dialog",
	"sap/m/Button",
	"sap/m/Label",
	"sap/m/Input",
	"sap/m/Panel",
	"sap/m/Switch",
	"sap/m/Text",
	"sap/m/Select",
	"sap/m/MessageToast",
], function (Controller, JSONModel, MessageBox, Dialog, Button, Label, Input, Panel, Switch, Text, Select, MessageToast) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GRInboundDeliveryItem", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItem
		 */
		onInit: function () {
			sap.ui.getCore().arrIDI = [];
			sap.ui.getCore().InbDelItm_DET = [];
			sap.ui.getCore().chkItem = [];
			sap.ui.getCore().serial_NOM = [];
			sap.ui.getCore().InbDelItm_HDR_set = [];
			this.setTemplate();
			this.getOwnerComponent().getRouter().getRoute("GRInboundDeliveryItem").attachPatternMatched(this.onRouteMatched, this);
		},
			onNav:function(){
			this.getOwnerComponent().getRouter(this).navTo("GRInboundDelivery");
			if (window.plugins.intentShim) {
					window.plugins.intentShim.unregisterBroadcastReceiver();
				}
		},
		onRouteMatched: function () {

			if (sap.ui.getCore().InbDelItmFlag) {
				this.bindHeader();
				this.bindListItem();
				sap.ui.getCore().InbDelItmFlag = false;
			}
	if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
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
if (window.plugins.intentShim) {
					window.plugins.intentShim.unregisterBroadcastReceiver();
				}
						}
					}
				});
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
			sap.ui.getCore().PID_laserValue = barcode;
			var retSrch = sap.ui.getCore().byId("SEARCHFIELD_InbDelItm").getValue();
			if (retSrch === "") {
				sap.ui.getCore().byId("SEARCHFIELD_InbDelItm").setValue(sap.ui.getCore().PID_laserValue);
				sap.ui.getCore().InbDelItmThis.onSearch();
				sap.ui.getCore().InbDelItmThis_laser.setValue("");
			} else {
				sap.ui.getCore().InbDelItmThis_laser.setValue("");
			}
		},
			onBar_InbDelItm: function (oEvent) {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.replace(/(\r\n|\n|\r)/gm, "");
						view.byId("SEARCHFIELD_InbDelItm").setValue(res);
						sap.ui.getCore().InbDelItmThis.onSearch();
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		onSearch: function (oEvent) {
			var searchString;
			if (oEvent === undefined) {
				searchString = this.byId("SEARCHFIELD_InbDelItm").getValue();
			} else {
				searchString = oEvent.mParameters.newValue;
			}
			if (searchString && searchString.length > 0) {
				var binding = this.InbDelItmList.getBinding("items");
				if (!searchString) {
					binding.filter([]);
				} else {
					binding.filter([new sap.ui.model.Filter([
						new sap.ui.model.Filter("ItemNo", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("MaterialDes", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("OpenQuantity", sap.ui.model.FilterOperator.Contains, searchString)
					], false)]);
				}
			} else {
				binding = this.InbDelItmList.getBinding("items");
				if (!searchString) {
					binding.filter([]);
				}
			}
		},
		bindHeader: function () {
			var that = this;
			var view = that.getView();
			this.oModel = view.getModel();

			var Detail = new JSONModel({
				Detail: sap.ui.getCore().inBoundItem
			});
			that.getView().setModel(Detail);
			this.oModel = view.getModel();
			if (sap.ui.getCore().DelDeliveryNote !== "") {
				view.byId("IDI_DEL_NOTE1").setVisible(true);
				view.byId("IDI_DEL_NOTE").setVisible(true);
				view.byId("IDI_DEL_NOTE").setText(sap.ui.getCore().DelDeliveryNote);
			}
			if (sap.ui.getCore().DelHedrText !== "") {
				view.byId("IDI_HDR_TXT1").setVisible(true);
				view.byId("IDI_HDR_TXT").setVisible(true);
				view.byId("IDI_HDR_TXT").setText(sap.ui.getCore().DelHedrText);
			}
			var data = sap.ui.getCore().header;
			view.byId("IDI_InbDel").setText(data.Delivery);
			view.byId("IDI_VEN").setText(data.Vendor);
			view.byId("IDI_CB").setText(data.VendorName);
			view.byId("IDI_CO").setText(data.PoNumber);
		},
		onChangeQty: function (oEvent) {
			var that = this;
			//	var view = that.getView();
			var path = oEvent.getSource().getBindingContext().getPath();
			var Item = that.InbDelItmList.getModel().getProperty(path);
			var Qty = Item.OpenQuantity;
			var searchString = oEvent.mParameters.newValue;
			var searchId = oEvent.mParameters.id;
			var inpId = sap.ui.getCore().byId(searchId);

			if (parseInt(searchString) > Qty || parseInt(searchString) <= 0) {
				inpId.setValue("");
				that.showAlert("Quantity should be greater or equal to open quantity");
			}
		},

		setTemplate: function () {
			var that = this;
			this.InbDelItmList = new sap.m.List({
				mode: "MultiSelect",
				selectionChange: function (oEvent) {
					that.onSelectionChange(oEvent);
				},
			});
			this.ItemListTemplate = new sap.m.CustomListItem({
				type: sap.m.ListType.Navigation,
				press: function (oEvent) {
					that.onSelectList(oEvent);
				},
				content: new sap.m.HBox({
					items: [new sap.m.VBox({
						width: "90%",
						items: [new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Item No"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: "{ItemNo}"
									})
								})]
							}),
							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Material No"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: "{Material} ({MaterialDes})"
									})
								})]
							}),

							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Open Quantity"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: "{OpenQuantity}  EA"
									})
								})]
							}),
							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Quantity"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: [new sap.m.HBox({
										width: "100%",
										items: [new Input("ID_INP", {
												value: {
													path: 'inp_qty',
													type: new sap.ui.model.type.Integer()
												},
												liveChange: function (oEvent) {
													that.onChangeQty(oEvent);
												},
											}).addStyleClass("sapUiSizeCompact"),
											new Text({
												text: "EA",
												width: "2rem"
											}).addStyleClass("sapUiTinyMarginTop sapUiTinyMarginBegin")
										]
									})]
								})]
							}),
							new sap.m.HBox("ID_HBX", {
								visible: "{path:'SerialSpecified', formatter:'com.crave.bristlecone.utils.Formatter.setVisible'}",
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Automatically Assign Sr. No"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: [new sap.m.HBox({
										width: "100%",
										items: [new sap.m.CheckBox({
												id: "",
												selected: true,
												select: function (oEvent) {
													var selected = oEvent.mParameters.selected;
													var a = oEvent.getSource().oParent.mAggregations;
													var b = a.items[1];
													if (selected) {
														b.setVisible(false);
													} else {
														b.setVisible(true);
													}
												}
											}),
											new Button({
												icon: "sap-icon://bar-code",
												visible: false,
												press: function (oevetn) {
													that.onCheckSerialization(oevetn);
												},
											})
										]

									})]

								})]
							}), new sap.m.HBox("ID_HBX_BTCH", {
								visible: "{path:'BatchSpecified', formatter:'com.crave.bristlecone.utils.Formatter.setVisible'}",
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Batch"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: new Input({
										value: "{Batch}",
										width: "30%"
									})

								})]
							})

						]
					})]
				})
			}).addStyleClass("sapUiTinyMargin");
		},
		bindListItem: function () {
			var that = this;
			var pnl = that.getView().byId("idPnlInbDelItm");
			that.InbDelItmList.destroyItems();
			sap.ui.getCore().movement_type = "101";

			var data = sap.ui.getCore().inBoundItem;
			sap.ui.getCore().InbDelItm_DET = data;

			for (var i = 0; i < data.length; i++) {
				//	data[i].Batch_New = data[i].Batch;
				data[i].inp_qty = data[i].OpenQuantity;
			}

			//binding list items
			if (data.length !== 0) {
				var jModel = new sap.ui.model.json.JSONModel();
				jModel.setData({
					modelData: sap.ui.getCore().inBoundItem
				});
				that.InbDelItmList.setModel(jModel);
				that.InbDelItmList.bindAggregation("items", "/modelData", that.ItemListTemplate);
				pnl.addContent(that.InbDelItmList);
			} else {
				var jModel = new sap.ui.model.json.JSONModel();
				jModel.setData({
					modelData: []
				});
				that.InbDelItmList.setModel(jModel);
				that.InbDelItmList.bindAggregation("items", "/modelData", that.ItemListTemplate);
				pnl.addContent(that.InbDelItmList);
			}
			var List = that.InbDelItmList;
			List.selectAll(true);

		},
		//////////////////////////////////////////list press////////////////////////////////////
		onSelectList: function (oEvent) {

			var item = oEvent.getParameter("listItem") || oEvent.getSource();
			var path = item.getBindingContext().getPath();
			sap.ui.getCore().InbDelItmDtlFlag = true;
			sap.ui.getCore().selectedInbDelItem = this.InbDelItmList.getModel().getProperty(path);
			sap.ui.core.UIComponent.getRouterFor(this).navTo("GRInboundDeliveryItemDtl");
		},
		onSelectionChange: function (oEvt) {
			var oList = oEvt.getSource();
			var path = oList.getSelectedContexts();
			sap.ui.getCore().chkItem = path.map(function (conts) {
				return conts.getObject();
			});
		},
		onMultiselect: function () {
			var that = this;
			var List = that.InbDelItmList;
			var Items = List.getSelectedItems();
			var length = Items.length;
			if (length === 0) {
				List.selectAll(true);
			} else {
				List.removeSelections(true);
			}
		},
		onConfirm: function () {
			try {
				// ;
				var that = this;
				var view = that.getView();
				var oModel = that.getView().getModel();
				var batchChanges = [];
				sap.ui.getCore().arrIDI = [];
				sap.ui.getCore().serial_NOM = [];
				var oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
					pattern: "yyyy-MM-dd"
				});
				var PstngDate = oDateFormat.format(new Date());
				var vendor = sap.ui.getCore().InbDelItm_HDR_set.Vendor;
				var RefDocNo = sap.ui.getCore().DelDeliveryNote;
				var HeaderTxt = sap.ui.getCore().DelHedrText;
				var userName = sap.ui.getCore().userName;

				if (sap.ui.getCore().chkItem === undefined) {
					sap.ui.getCore().busy_dialogRI.close();
					MessageToast.show("Please select atlease one item to post.");
				} else if (sap.ui.getCore().chkItem.length !== 0) {
					/*	if mat is batch specific*/

					{
						var dialog = new Dialog({
							title: 'Success',
							type: 'Message',
							state: 'Success',
							content: new sap.m.Text({
								text: 'Document Posted 5000078453 Successfully.'
							}),
							beginButton: new Button({
								text: 'OK',
								press: function () {

									var data = [];
									for (var i = 0; i < sap.ui.getCore().chkItem.length; i++) {
										for (var j = 0; j < sap.ui.getCore().inBoundItem.length; j++)
											if (sap.ui.getCore().inBoundItem[j].PoNumber === sap.ui.getCore().chkItem[i].PoNumber) {
												data.push(sap.ui.getCore().inBoundItem[j]);
											}
									}

									for (i = 0; i < sap.ui.getCore().inBoundItem.length; i++) {
										for (var j = 0; j < sap.ui.getCore().chkItem.length; j++) {
											if (sap.ui.getCore().chkItem[j].PoNumber === sap.ui.getCore().inBoundItem[i].PoNumber) {
												var updatedQty = sap.ui.getCore().inBoundItem[i].OpenQuantity - sap.ui.getCore().chkItem[j].inp_qty;

												sap.ui.getCore().inBoundItem[i].OpenQuantity = updatedQty;
											}

										}
									}

									view.getController().bindListItem();
									var itemLength = sap.ui.getCore().inBoundItem.length - 1;
									for (var j = data.length - 1; j >= 0; j--) {
										for (var k = itemLength; k >= 0; k--) {

											if (data[j].PoNumber === sap.ui.getCore().inBoundItem[k].PoNumber) {
												if (sap.ui.getCore().inBoundItem[k].OpenQuantity > 0) {
													sap.ui.getCore().TfirstList[sap.ui.getCore().inboundIndex].items = sap.ui.getCore().inBoundItem;
													itemLength = itemLength - 1;
												} else {
													itemLength = itemLength - 1;
													var data1 = sap.ui.getCore().inBoundItem.splice(k, 1);
													sap.ui.getCore().inBoundItem = sap.ui.getCore().inBoundItem;
													sap.ui.getCore().TfirstList[sap.ui.getCore().inboundIndex].items = sap.ui.getCore().inBoundItem;
												}
											}
										}
									}

									if (sap.ui.getCore().TfirstList[sap.ui.getCore().inboundIndex].items.length === 0) {
										sap.ui.getCore().TfirstList.splice(sap.ui.getCore().inboundIndex, 1);
									}

									dialog.close();
									view.getController().bindListItem();
									//sap.ui.getCore().busy_dialogRI.close();
									if (sap.ui.getCore().inBoundItem.length !== 0) {
										sap.ui.getCore().chkItem = [];
										view.getController().bindListItem();
									} else {
										sap.ui.getCore().chkItem = [];
										sap.ui.core.UIComponent.getRouterFor(that).navTo("GRInboundDelivery", {});
										// util.navBack();
									}

								}
							}),
							afterClose: function () {

								dialog.destroy();
							}
						});
						dialog.open();

					}

				} else {

					MessageToast.show("Please select atlease one item to post.");

				}
			} catch (e) {

				console.log(e);
			}
		},
		showAlert: function (msg) {
			var bCompact = !!this.getView().$().closest(".sapUiSizeCompact").length;
			MessageBox.alert(
				msg, {
					styleClass: bCompact ? "sapUiSizeCompact" : ""
				}
			);
		},
		// ALERT MESSAGES POPUPS
		showError: function (msg) {
				var bCompact = !!this.getView().$().closest(".sapUiSizeCompact").length;
				MessageBox.alert(
					msg, {
						styleClass: bCompact ? "sapUiSizeCompact" : ""
					}
				);
			}
			/**
			 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
			 * (NOT before the first rendering! onInit() is used for that one!).
			 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItem
			 */
			//	onBeforeRendering: function() {
			//
			//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItem
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItem
		 */
		//	onExit: function() {
		//
		//	}

	});

});