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

	return Controller.extend("com.crave.bristlecone.controller.GRReservationItem", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRReservationItem
		 */
		onInit: function () {
			sap.ui.getCore().arrRI = [];
			sap.ui.getCore().serial_NOM = [];

			this.setTemplate();
			this.getOwnerComponent().getRouter().getRoute("GRReservationItem").attachPatternMatched(this.onRouteMatched, this);
		},
			onBarResItm: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.replace(/(\r\n|\n|\r)/gm, "");
						view.byId("SEARCHFIELD_RES_ITM").setValue(res);
						sap.ui.getCore().ResItmThis.onSearch();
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
			this.getOwnerComponent().getRouter(this).navTo("GRReservation");
		},
		onRouteMatched: function () {
			// sap.ui.getCore().oMyCurrentView = "ReservationItem";
			if (sap.ui.getCore().RESListItmFlag) {
				this.bindHeader();
				this.bindListItem();
				sap.ui.getCore().RESListItmFlag = false;
			}
		},
		onSearch: function (oEvent) {
			var searchString;
			if (oEvent === undefined) {
				searchString = this.byId("SEARCHFIELD_RES_ITM").getValue();
			} else {
				searchString = oEvent.mParameters.newValue;
			}
			if (searchString && searchString.length > 0) {
				var binding = this.ResItemList.getBinding("items");
				if (!searchString) {
					binding.filter([]);
				} else {
					binding.filter([new sap.ui.model.Filter([
						new sap.ui.model.Filter("ResMatPos", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("MatDesc", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("ResrvQunt", sap.ui.model.FilterOperator.Contains, searchString)
					], false)]);
				}
			} else {
				binding = this.ResItemList.getBinding("items");
				if (!searchString) {
					binding.filter([]);
				}
			}
		},
		onChangeQty: function (oEvent) {
			var that = this;
			//	var view = that.getView();
			var path = oEvent.getSource().getBindingContext().getPath();
			var Item = that.ResItemList.getModel().getProperty(path);
			var Qty = Item.AvaQunt;
			var searchString = oEvent.mParameters.newValue;
			var searchId = oEvent.mParameters.id;
			var inpId = sap.ui.getCore().byId(searchId);

			if (parseInt(searchString) > Qty || parseInt(searchString) <= 0) {
				inpId.setValue("");
				that.showAlert("Quantity should be greater or equal to open quantity");
			}
			if (searchString == "") {
				this.byId("BtnRIConfirm").setEnabled(false);
			}
			if (searchString !== "") {
				this.byId("BtnRIConfirm").setEnabled(true);
			}

		},
		//////////////////////////////////////////////Binding////////////////////////////////////////////
		bindHeader: function () {
			var that = this;
			var view = that.getView();
			this.oModel = view.getModel();

			var Detail = new JSONModel({
				Detail: sap.ui.getCore().header
			});
			that.getView().setModel(Detail);
			this.oModel = view.getModel();
			this.oModel = view.getModel();
			var oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "yyyy-MM-dd"
			});

			if (sap.ui.getCore().ResDeliveryNote !== "") {
				view.byId("DEL_NOTE1").setVisible(true);
				view.byId("DEL_NOTE").setVisible(true);
				view.byId("DEL_NOTE").setText(sap.ui.getCore().ResDeliveryNote);
			}

			var data = sap.ui.getCore().header;
			sap.ui.getCore().RES_HDR_set = data;
			view.byId("RES_NUM").setText(data.ReserveNo);
			var date = oDateFormat.format(new Date(data.DocDate));
			view.byId("DOC_DATE").setText(date);
			view.byId("VEN_CODE").setText(data.VendorName);
			view.byId("VEN_DESC").setText(data.VendorDesc);

		},
		//////////////////////////////////////////////////////////////////////////////////////////////
		setTemplate: function () {
			var that = this;
			this.ResItemList = new sap.m.List({
				mode: "MultiSelect",
				selectionChange: function (OEvent) {
					that.onSelectionChange(OEvent);
				}

			});
			this.ItemListTemplate = new sap.m.CustomListItem({
				type: sap.m.ListType.Navigation,
				// highlight:"information",
				press: function (OEvent) {
					that.onSelectList(OEvent);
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
										text: "{ResMatPos}"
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
										text: "{Material} ({MatDesc})"
									})
								})]
							}),

							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Available Quantity"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: new Text({
										text: "{AvaQunt} EA"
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
										items: [new Input("RI_INP", {
												value: {
													path: 'inp_qty',
													type: new sap.ui.model.type.Integer()
												},
												liveChange: function (OEvent) {
													that.onChangeQty(OEvent);
												}
											}).addStyleClass("sapUiSizeCompact"),
											new Text({
												text: "EA",
												width: "2rem"
											}).addStyleClass("sapUiTinyMarginTop sapUiTinyMarginBegin")
										]
									})]
								})]
							}),
							new sap.m.HBox("RI_HBX", {
								visible: "{path:'MatTyp', formatter:'com.crave.bristlecone.utils.Formatter.setVisibleSerial'}",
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
												press: function (oevent) {
													that.onCheckSerialization(oevent);
												}
											})
										]

									})]

								})]
							}),
							new sap.m.HBox("RI_HBX_BTCH", {
								visible: "{path:'MatTyp', formatter:'com.crave.bristlecone.utils.Formatter.setVisibleBtch'}",
								items: [new sap.m.VBox({
									width: "50%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Batch"
									})
								}), new sap.m.VBox({
									width: "50%",
									items: new Input("batchInp", {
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
			var view = that.getView();
			var oModel = view.getModel();
			var pnl = that.getView().byId("idPnlResItmList");

			var data = sap.ui.getCore().inBoundItem;
			sap.ui.getCore().ResItem_DET = data;
			for (var i = 0; i < data.length; i++) {
				data[i].inp_qty = data[i].AvaQunt;
			}
			//binding list items
			if (data.length !== 0) {
				var jModel = new sap.ui.model.json.JSONModel();
				jModel.setData({
					modelData: data
				});
				that.ResItemList.setModel(jModel);
				that.ResItemList.bindAggregation("items", "/modelData", that.ItemListTemplate);
				pnl.addContent(that.ResItemList);
			} else {
				jModel = new sap.ui.model.json.JSONModel();
				jModel.setData({
					modelData: []
				});
				that.ResItemList.setModel(jModel);
				that.ResItemList.bindAggregation("items", "/modelData", that.ItemListTemplate);
				pnl.addContent(that.ResItemList);
			}
			var List = that.ResItemList;
			List.selectAll(true);
			// sap.ui.getCore().busy_dialogRI.close();

		},
		///////////////////////////////////////////////////////////////////////////////////////////
		onSelectList: function (oEvent) {
			//	sap.ui.getCore().busy_dialogRI.open();
			var item = oEvent.getParameter("listItem") || oEvent.getSource();
			var path = item.getBindingContext().getPath();
			sap.ui.getCore().RESListItmDtlFlag = true;
			var selectedOrder = this.ResItemList.getModel().getProperty(path);
			sap.ui.getCore().selectedResItem = selectedOrder;
			sap.ui.getCore().selectedResItemNum = selectedOrder.ResMatPos;
			sap.ui.getCore().selectedResNum = selectedOrder.ReserveNum;
			sap.ui.core.UIComponent.getRouterFor(this).navTo("GRReservationItemDetail", {});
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
			var List = that.ResItemList;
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
				// sap.ui.getCore().busy_dialogRI.open();
				var that = this;
				var view = that.getView();
				var oModel = that.getView().getModel();
				var batchChanges = [];
				sap.ui.getCore().arrRI = [];
				sap.ui.getCore().serial_NOM = [];
				var oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
					pattern: "yyyy-MM-dd"
				});
				var PstngDate = oDateFormat.format(new Date());
				var vendor = sap.ui.getCore().RES_HDR_set.Vendor;
				var RefDocNo = sap.ui.getCore().ResDeliveryNote;
				var HeaderTxt = sap.ui.getCore().ResHdrTxt;

				if (sap.ui.getCore().chkItem.length === 0) {
					// sap.ui.getCore().busy_dialogRI.close();
					MessageToast.show("Please select atlease one item to post.");
				} else if (sap.ui.getCore().chkItem.length !== 0) {
					/*	if mat is batch specific*/
					for (var i = 0; i < sap.ui.getCore().chkItem.length; i++) {
						if (sap.ui.getCore().chkItem[i].BatchSpecified) {
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StrLoc,
								"Batch": sap.ui.getCore().chkItem[i].Batch,
								"MoveType": sap.ui.getCore().chkItem[i].MovTyp,
								"StckType": "",
								"SpecStock": "",
								"Vendor": vendor,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"ItemText": "",
								"ReservNo": sap.ui.getCore().chkItem[i].ReserveNum,
								"ResItem": sap.ui.getCore().chkItem[i].ResItem
							};
							sap.ui.getCore().arrRI.push(sdata);
						}
						/*	if mat is serialized specific*/
						else if (sap.ui.getCore().chkItem[i].SerialSpecified && sap.ui.getCore().Serial_manual) {
							var ItemNo = sap.ui.getCore().chkItem[i].MatdocItm;
							for (i = 0; i < sap.ui.getCore().Serial_No.length; i++) {
								var bb = {
									"MatdocItm": ItemNo,
									"Serialno": sap.ui.getCore().Serial_No[i],
									"Uii": "12"
								};
								sap.ui.getCore().serial_NOM.push(bb);
							}
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StrLoc,
								"Batch": "",
								"MoveType": sap.ui.getCore().chkItem[i].MovTyp,
								"StckType": "",
								"SpecStock": "",
								"Vendor": vendor,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"ItemText": "",
								"ReservNo": sap.ui.getCore().chkItem[i].ReserveNum,
								"ResItem": sap.ui.getCore().chkItem[i].ResMatPos
							};
							sap.ui.getCore().arrRI.push(sdata);
						} else if (sap.ui.getCore().chkItem[i].SerialSpecified && !sap.ui.getCore().Serial_manual) {
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StrLoc,
								"Batch": "",
								"MoveType": sap.ui.getCore().chkItem[i].MovTyp,
								"StckType": "",
								"SpecStock": "",
								"Vendor": vendor,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"ItemText": "",
								"ReservNo": sap.ui.getCore().chkItem[i].ReserveNum,
								"ResItem": sap.ui.getCore().chkItem[i].ResMatPos,
								//if mat is serial specific and serial number is auto than below filed should be taken
								"AutoSerialization": ""
							};
							sap.ui.getCore().arrRI.push(sdata);
						} else {
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StrLoc,
								"Batch": "",
								"MoveType": sap.ui.getCore().chkItem[i].MovTyp,
								"StckType": "",
								"SpecStock": "",
								"Vendor": vendor,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"ItemText": "",
								"ReservNo": sap.ui.getCore().chkItem[i].ReserveNum,
								"ResItem": sap.ui.getCore().chkItem[i].ResMatPos
							};
							sap.ui.getCore().arrRI.push(sdata);
						}
					}
					var postEntry = {
						"DocDate": PstngDate + "T00:00:00", // Today's date,
						"PostDate": PstngDate + "T00:00:00", // Today's date,
						"RefDoc": RefDocNo,
						"MatSlip": "",
						"DocHeadTxt": HeaderTxt,
						"GmCode": "01",
						"ResItemRel": sap.ui.getCore().arrRI
					};

					if (sap.ui.getCore().serial_NOM !== "") {
						postEntry.ResSerialRel = sap.ui.getCore().serial_NOM;
					}

					var dialog = new Dialog({
						title: 'Success',
						type: 'Message',
						state: 'Success',
						content: new sap.m.Text({
							text: 'Document Posted 4900067321 Successfully.'
						}),
						beginButton: new Button({
							text: 'OK',
							press: function () {
								//		sap.ui.getCore().busy_dialogRI.open();

								for (var i = 0; i < sap.ui.getCore().inBoundItem.length; i++) {
									for (var j = 0; j < sap.ui.getCore().chkItem.length; j++) {
										if (sap.ui.getCore().chkItem[j].PoNumber === sap.ui.getCore().inBoundItem[i].PoNumber) {
											var updatedQty = sap.ui.getCore().inBoundItem[i].AvaQunt - sap.ui.getCore().chkItem[j].inp_qty;

											sap.ui.getCore().inBoundItem[i].AvaQunt = updatedQty;
										}

									}
								}

								for (var i = 0; i < sap.ui.getCore().chkItem.length; i++) {
									var data = sap.ui.getCore().inBoundItem.filter(function (item) {
										return item.ReserveNum === sap.ui.getCore().chkItem[i].ReserveNum;
									});
								}
								var itemLength = sap.ui.getCore().inBoundItem.length - 1;
								//sap.ui.getCore().ResFilterData
								for (var j = data.length - 1; j >= 0; j--) {
									for (var k = itemLength; k >= 0; k--) {
										if (data[j].ReserveNum === sap.ui.getCore().inBoundItem[k].ReserveNum) {
											if (sap.ui.getCore().inBoundItem[k].AvaQunt > 0) {
												sap.ui.getCore().ResFilterData[sap.ui.getCore().resIndex].items = sap.ui.getCore().inBoundItem;
												itemLength = itemLength - 1;
											} else {
												itemLength = itemLength - 1;
												sap.ui.getCore().inBoundItem.splice(k, 1);
												sap.ui.getCore().ResFilterData[sap.ui.getCore().resIndex].items.splice(k, 1);
											}
										}
									}
								}
								if (sap.ui.getCore().ResFilterData[sap.ui.getCore().resIndex].items.length === 0) {
									sap.ui.getCore().ResFilterData.splice(sap.ui.getCore().resIndex, 1);
								}
								dialog.close();
								view.getController().bindListItem();
								//		sap.ui.getCore().busy_dialogRI.close();
								if (sap.ui.getCore().inBoundItem.length !== 0) {
									sap.ui.getCore().chkItem = [];
									view.getController().bindListItem();
								} else {
									sap.ui.getCore().chkItem = [];
									sap.ui.core.UIComponent.getRouterFor(that).navTo("GRReservation", {});
								}
								

							}
						}),
						afterClose: function () {
							//	sap.ui.getCore().busy_dialogRI.close();
							dialog.destroy();
						}
					});
					//sap.ui.getCore().busy_dialogRI.close();
					dialog.open();
				}
			} catch (e) {
				//	sap.ui.getCore().busy_dialogRI.close();
				console.log(e);
			}
		},
		//////////////////////////////////////////Popup messages//////////////////////////////////////////////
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
			var retSrch = that.getView().byId("SEARCHFIELD_RES_ITM").getValue();
			if (retSrch === "") {
				that.getView().byId("SEARCHFIELD_RES_ITM").setValue(sap.ui.getCore().MPL_laserValue);
				sap.ui.getCore().ResItmThis.onSearch();
				sap.ui.getCore().ResItmThis_laser.setValue("");
			} else {
				sap.ui.getCore().ResItmThis_laser.setValue("");
			}
		},
			/**
			 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
			 * (NOT before the first rendering! onInit() is used for that one!).
			 * @memberOf com.crave.bristlecone.view.GRReservationItem
			 */
			//	onBeforeRendering: function() {
			//
			//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRReservationItem
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRReservationItem
		 */
		//	onExit: function() {
		//
		//	}

	});

});