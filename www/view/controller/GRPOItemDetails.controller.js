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
	"com/crave/bristlecone/utils/util"
], function (Controller, JSONModel, MessageBox, Dialog, Button, Label, Input, Panel, Switch, Text, Select, MessageToast, util) {

	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GRPOItemDetails", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRPOItemDetails
		 */
		onInit: function () {
			sap.ui.getCore().arr = [];
			sap.ui.getCore().serial_NOM = [];
			sap.ui.getCore().chkItem = [];
			sap.ui.getCore().PO_HDR_set = [];
			this.setTemplate();
			this.getOwnerComponent().getRouter().getRoute("GRPOItemDetails").attachPatternMatched(this.onRouteMatched, this);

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
		onNav:function(){
			this.getOwnerComponent().getRouter(this).navTo("GRMultplePOList");
		},
		onRouteMatched: function (oEvent) {
			this.bindHeader();
			this.bindListItem();
		},
		bindHeader: function () {
			var that = this;
			var view = that.getView();
			this.oModel = view.getModel();
			var Detail = new JSONModel({
				Detail: sap.ui.getCore().data
			});
			that.getView().setModel(Detail);
			if (sap.ui.getCore().PoDeliveryNote !== "") {
				view.byId("idPoDeliveryNote1").setVisible(true);
				view.byId("idPoDeliveryNote").setVisible(true);
				view.byId("idPoDeliveryNote").setText(sap.ui.getCore().PoDeliveryNote);
			} else {
				view.byId("idPoDeliveryNote1").setVisible(false);
				view.byId("idPoDeliveryNote").setVisible(false);

			}
			if (sap.ui.getCore().PoComment !== "") {
				view.byId("idPoComment1").setVisible(true);
				view.byId("idPoComment").setVisible(true);
				view.byId("idPoComment").setText(sap.ui.getCore().PoComment);
			} else {
				view.byId("idPoComment1").setVisible(false);
				view.byId("idPoComment").setVisible(false);

			}
			view.byId("idPoNumber").setText(sap.ui.getCore().selectedListData.PoNumber);
			view.byId("idPoVendorCode").setText(sap.ui.getCore().selectedListData.Vendor);
			view.byId("idPoVendorName").setText(sap.ui.getCore().selectedListData.VendorName);
			// if (sap.ui.getCore().selectedPoNum !== "") {
			// 	this.oModel.read("/Get_POheader_DetailsSet('" + sap.ui.getCore().selectedPoNum + "')", null, null, true, function (oResponse) {
			// 		var data = oResponse;
			// 		sap.ui.getCore().PO_HDR_set = data;
			// 		if (data.length !== 0) {
			// 			view.byId("idPoNumber").setText(data.PoNumber);
			// 			view.byId("idPoVendorCode").setText(data.Vendor);
			// 			view.byId("idPoVendorName").setText(data.VendorName);

			// 		}
			// 	}, function (oError) {
			// 		that.showError("Something went wrong!", oError);
			// 	});
			// }
		},
		setTemplate: function () {
			var that = this;
			this.PoItemDetailList = new sap.m.List({
				mode: "MultiSelect"
			});
			this.ItemListTemplate = new sap.m.CustomListItem({
				selected: "{isSelected}",
				type: sap.m.ListType.Navigation,
				press: function (oEvent) {
					that.onSelectList(oEvent);
				},

				content: new sap.m.HBox({
					items: [new sap.m.VBox({
						width: "100%",
						items: [new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Item No"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: new Text({
										text: "{ItemNo}"
									})
								})]
							}),
							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Material No"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: new Text({
										text: "{Material} ({MaterialDes})"
									})
								})]
							}),
							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Storage Location"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: new sap.m.ComboBox({
										showSecondaryValues: true,
										selectedKey: "{StLoc}",
										items: {
											path: "oStorageLocationG>/oStorageLocationG",
											templateShareable: true,
											template: new sap.ui.core.ListItem({
												key: "{oStorageLocationG>StrLoc}",
												text: "{oStorageLocationG>StrLoc}",
												additionalText: "{oStorageLocationG>StrLocDesc}"
											})
										}
									})
								})]
							}),
							new sap.m.HBox({
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Open Qty"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: new Text({
										text: "{OpenQuantity}"
									})
								})]
							}),
							new sap.m.HBox({

								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Qty"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: [new sap.m.HBox({
										// width: "100%",
										items: [new sap.m.Input({
												value: {
													path: 'inp_qty',
													type: new sap.ui.model.type.Integer()
												},
												liveChange: function (oEvent) {
													that.onChangeQty(oEvent);
												},

												editable: false

											}).addStyleClass("sapUiSizeCompact"),
											new Button({
												icon: "sap-icon://edit",
												press: function (oEvent) {
													that.onEditQty(oEvent);
												},
											}).addStyleClass("sapUiSizeCompact "),
											new Label({
												text: "{Uom}"
											}).addStyleClass("sapUiTinyMarginTop")

										]
									})]
								})]
							}),
							new sap.m.HBox({
								visible: "{path:'SerialSpecified', formatter:'com.crave.bristlecone.utils.Formatter.setVisible'}",
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Automatically Assign Sr. No"
									})
								}), new sap.m.VBox({
									width: "60%",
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
												icon: "sap-icon://customfont/serial",
												visible: false,
												press: function () {
													that.onCheckSerialization();
												}
											}).addStyleClass("sapUiSizeCompact")
										]

									})]

								})]
							}), new sap.m.HBox({
								visible: "{path:'BatchSpecified', formatter:'com.crave.bristlecone.utils.Formatter.setVisible'}",
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Batch"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: [new sap.m.HBox({
										items: [new sap.m.Input({
												value: "{parts :['BatchSpecified','Batch'],formatter:'com.crave.bristlecone.utils.Formatter.batchValue'}",
												liveChange: function (oEvent) {
													// var a= oEvent;
													var path = oEvent.getSource().getBindingContext().getPath();
													var batch_new = oEvent.mParameters.value;
													this.getModel().setProperty(path + "/Batch_New", batch_new);
												}
											}).addStyleClass("sapUiSizeCompact"),
											new sap.m.Button({
												visible: "{=!${Batch}}",
												width: "20%",
												press: function () {
													that.showBatchPopUpDialog();
												},
												icon: "sap-icon://customfont/batch"
											}).addStyleClass("sapUiSizeCompact")
										]
									})]
								})]
							}),
							new sap.m.HBox({
								visible: "{path:'BatchSpecified', formatter:'com.crave.bristlecone.utils.Formatter.setVisible'}",
								items: [new sap.m.VBox({
									width: "40%",
									items: new Label({
										design: sap.m.LabelDesign.Bold,
										text: "Vendor Batch"
									})
								}), new sap.m.VBox({
									width: "60%",
									items: [new sap.m.HBox({
										items: [new sap.m.Input("PID_INP_VBTCH", {
											value: "{VendorBatch}"
										}).addStyleClass("sapUiSizeCompact")]
									})]
								})]
							})
						]
					})]
				}).addStyleClass("sapUiSizeCompact")
			}).addStyleClass("sapUiTinyMargin");
		},
			onBar_POItm: function (oEvent) {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						sap.ui.getCore().PoItemsDetailThis.oScannerQty = Number(res.split("/")[2]);
						res = res.split("/")[0];
						view.byId("SEARCHFIELD_PoItemDetail").setValue(res);
						sap.ui.getCore().PoItemsDetailThis.onSearch();
						res = "";

					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		showBatchPopUpDialog: function (oEvent) {
			var oPOObject = oEvent.getSource().getBindingContext().getObject();
			this.isEnteredQtyValid = false;
			if (!oPOObject.hasOwnProperty("custBatchData")) {
				oPOObject.custBatchData = [{
					custBatch: "",
					BatchQty: ""
				}, {
					custBatch: "",
					BatchQty: ""
				}]
			}
			var that = this;
			if (!this.batchDialog) {
				this.batchDialog = new sap.m.Dialog({
					contentWidth: "50%",
					title: "PO Item Batch",
					content: [new sap.m.Table({
						mode: "Delete",
						headerToolbar: [
							new sap.m.Toolbar({
								content: [new sap.m.ToolbarSpacer(), new sap.m.Button({
									icon: "sap-icon://add",
									press: function () {
										var obj = that.batchDialog.getModel("custBatch").getData().custBatch;
										obj[0].custBatchData.push({
											custBatch: "",
											BatchQty: ""
										});
										that.batchDialog.getModel("custBatch").refresh();
									}
								})]
							})
						],
						columns: [new sap.m.Column({
							header: [
								new sap.m.Label({
									design: "Bold",
									text: "Batch"
								})
							]
						}), new sap.m.Column({
							header: [
								new sap.m.Label({
									design: "Bold",
									text: "Quantity"
								})
							]
						})],
						"delete": function (oEvent) {
							var oCtx = oEvent.getParameter("listItem").getBindingContext("custBatch");
							var sPathNum = Number(oCtx.getPath().split("/")[4]);
							var oModel = oEvent.getSource().getModel("custBatch")
							oModel.getData().custBatch[0].custBatchData.splice(sPathNum, 1);
							oModel.refresh();
						},
						items: {
							path: "custBatch>/custBatch/0/custBatchData", //Your OData model path
							template: new sap.m.ColumnListItem({
								cells: [
									new sap.m.Input({
										value: "{custBatch>custBatch}"
									}),
									new sap.m.Input({
										valueState: {
											path: "custBatch>BatchQty",
											formatter: function (data) {
												var oModleData = this.getModel("custBatch").getData().custBatch[0];
												var oTotalQty = oModleData.OpenQuantity,
													totalEntredQty = 0;
												oModleData.custBatchData.map(function (obj) {
													totalEntredQty += Number(obj.BatchQty);
												});
												if (totalEntredQty <= Number(oTotalQty)) {
													that.isEnteredQtyValid = true;
												} else {
													that.isEnteredQtyValid = false;
												}
											}
										},
										value: "{custBatch>BatchQty}"
									})
								]
							})
						}
					})],
					beginButton: new sap.m.Button({
						text: "OK",
						press: function () {
							var oBatchData = that.batchDialog.getModel("custBatch").getData().custBatch;
							var bAllFieldFilled = oBatchData[0].custBatchData.map(function (obj) {
								if (obj.custBatch !== "" && obj.BatchQty === "") {
									return false;
								} else if (obj.custBatch === "" && obj.BatchQty !== "") {
									return false;
								} else if (obj.custBatch !== "" && obj.BatchQty !== "") {
									return true;
								} else if (obj.custBatch === "" && obj.BatchQty === "") {
									return true;
								}
							})
							if (!that.isEnteredQtyValid) {
								sap.m.MessageBox.alert("Total quantity exceeds the open quantity");
								return;
							}
							if (bAllFieldFilled.indexOf(false) === -1) {
								that.batchDialog.close();
							} else {
								sap.m.MessageBox.alert("All PO Item Batch's & Quantity are requred");
							}
						}
					}),
					endButton: new sap.m.Button({
						text: "Cancel",
						press: function () {
							var oBatchData = that.batchDialog.getModel("custBatch");
							delete oBatchData.getData().custBatch[0].custBatchData;
							oBatchData.refresh();
							that.batchDialog.close();
						}
					}),
					afterClose: function () {
						that.batchDialog.close();
					}
				}).addStyleClass("sapUiSizeCompact");
			}

			this.batchDialog.setModel(new sap.ui.model.json.JSONModel({
				custBatch: [oPOObject]
			}), "custBatch");
			this.batchDialog.open();

		},
		bindListItem: function () {
			var that = this;
			var view = that.getView();
			var pnl = that.getView().byId("idPnlPoItemList");
			that.PoItemDetailList.destroyItems();

			var data = sap.ui.getCore().Items;
			sap.ui.getCore().POITM_DET = data;
			for (var i = 0; i < data.length; i++) {
				data[i].Batch_New = data[i].Batch;
				data[i].inp_qty = "0"; //data[i].OpenQuantity;
				data[i].isSelected = false;
			}

			//binding list items
			if (data.length !== 0) {
				//	data[0].Material
				var jModel = new sap.ui.model.json.JSONModel();
				jModel.setData({
					modelData: data
				});
				that.PoItemDetailList.setModel(jModel);
				that.PoItemDetailList.bindAggregation("items", "/modelData", that.ItemListTemplate);
				pnl.addContent(that.PoItemDetailList);
			} else {
				var jModel = new sap.ui.model.json.JSONModel();
				jModel.setData({
					modelData: []
				});
				that.PoItemDetailList.setModel(jModel);
				that.PoItemDetailList.bindAggregation("items", "/modelData", that.ItemListTemplate);

				pnl.addContent(that.PoItemDetailList);

			}
			//var List = that.PoItemDetailList;
			//List.selectAll(true);
			view.byId("SEARCHFIELD_PoItemDetail").focus(true);
			// sap.ui.getCore().busy_dialogPID.close();

		},
			onSearch: function (oEvent) {
			var searchString;
			if (oEvent === undefined) {
				searchString = this.byId("SEARCHFIELD_PoItemDetail").getValue();
			} else {
				searchString = oEvent.mParameters.newValue === undefined ? oEvent.getParameter("query") : oEvent.mParameters.newValue;
			}
			var binding = null;
			if (searchString && searchString.length > 0) {
				binding = this.PoItemDetailList.getBinding("items");
				if (!searchString) {
					binding.filter([]);
				} else {
					binding.filter([new sap.ui.model.Filter([
						new sap.ui.model.Filter("ItemNo", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("Material", sap.ui.model.FilterOperator.Contains, searchString),
						new sap.ui.model.Filter("MaterialDes", sap.ui.model.FilterOperator.Contains, searchString)
					], false)]);
				}
			} else {
				binding = this.PoItemDetailList.getBinding("items");
				if (!searchString) {
					binding.filter([]);
				}
			}
		
		},
			onSelectList: function (oEvent) {
			var that = this;
			// sap.ui.getCore().busy_dialogPID.open();
			var item = oEvent.getParameter("listItem") || oEvent.getSource();
			var path = item.getBindingContext().getPath();
			sap.ui.getCore().Details = [];
			sap.ui.getCore().Details.push(oEvent.getSource().getModel().getData().modelData[path.slice(11)]);

			sap.ui.getCore().selectedSinglePoItem = this.PoItemDetailList.getModel().getProperty(path);
			// sap.ui.getCore().busy_dialogPID.close();
			sap.ui.core.UIComponent.getRouterFor(this).navTo("GRPoSingleItemDetail");
		},
		onMultiselect: function () {
			var that = this;
			var List = that.PoItemDetailList;
			var Items = List.getSelectedItems();
			var length = Items.length;
			if (length === 0) {
				List.selectAll(true);
			} else {
				List.removeSelections(true);
			}
		},
		onEditQty: function (oEvent) {
			var a = oEvent.getSource().oParent.mAggregations.items[0];
			a.setEditable(true);
			a.focus(true);
		},
		onChangeQty: function (oEvent) {
			var that = this;
			//	var view = that.getView();
			var path = oEvent.getSource().getBindingContext().getPath();
			var Item = that.PoItemDetailList.getModel().getProperty(path);
			var Qty = Item.OpenQuantity;
			var searchString = oEvent.mParameters.newValue;
			var searchId = oEvent.mParameters.id;
			var inpId = sap.ui.getCore().byId(searchId);

			if (parseInt(searchString) > Qty || parseInt(searchString) <= 0) {
				inpId.setValue("");
				that.showAlert("Quantity should be greater or equal to open quantity");
			}
		},
			onConfirm: function () {
			try {
				var that = this;
				var view = that.getView();
					// view.setBusy(true);
				//sap.ui.getCore().busy_dialogPID.open();
				var oModel = that.getView().getModel();
				var batchChanges = [],
					arrNeg = [];
				sap.ui.getCore().arr = [];
				sap.ui.getCore().serial_NOM = [];
				var oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
					pattern: "yyyy-MM-dd"
				});
				var PstngDate = oDateFormat.format(new Date());
				var DocDate = oDateFormat.format(new Date());
				sap.ui.getCore().chkItem = this.PoItemDetailList.getSelectedContexts().map(function (context) {
					return context.getObject();
				});
				if (sap.ui.getCore().chkItem === undefined) {
				// view.setBusy(false);
					sap.m.MessageBox.alert("Please select atlease one item to post.");
				} else if (sap.ui.getCore().chkItem.length !== 0) {
					/*	if mat is batch specific*/
					sap.ui.getCore().chkItem.map(function (obj) {
						arrNeg.push(Number(obj.inp_qty) > 0);
					});
					if (arrNeg.indexOf(false) !== -1) {
						sap.m.MessageBox.alert("Quantity should be greater than zero.");
						return;
					}
					for (var i = 0; i < sap.ui.getCore().chkItem.length; i++) {
						if (sap.ui.getCore().chkItem[i].BatchSpecified) {
							if (sap.ui.getCore().chkItem[i].hasOwnProperty("custBatchData")) {
								sap.ui.getCore().chkItem[i].custBatchData.forEach(function (obj) {
									if (obj.BatchQty && obj.custBatch) {
										var sdata = {
											"Material": sap.ui.getCore().chkItem[i].Material,
											"Plant": sap.ui.getCore().chkItem[i].Plant,
											"StgeLoc": sap.ui.getCore().chkItem[i].StLoc,
											"Batch": obj.custBatch,
											"Vendrbatch": sap.ui.getCore().chkItem[i].VendorBatch,
											"MoveType": sap.ui.getCore().movement_type,
											"StckType": sap.ui.getCore().chkItem[i].StockType,
											"SpecStock": sap.ui.getCore().chkItem[i].SpecialStock,
											"Vendor": sap.ui.getCore().PO_HDR_set.Vendor,
											"ValType": sap.ui.getCore().chkItem[i].ValuationType,
											"EntryQnt": obj.BatchQty,
											"EntryUom": sap.ui.getCore().chkItem[i].Uom,
											"PoNumber": sap.ui.getCore().chkItem[i].PoNumber,
											"PoItem": sap.ui.getCore().chkItem[i].ItemNo,
											"MvtInd": "B"
										};
										sap.ui.getCore().arr.push(sdata);
									}
								});
							} else {
								var sdata = {
									"Material": sap.ui.getCore().chkItem[i].Material,
									"Plant": sap.ui.getCore().chkItem[i].Plant,
									"StgeLoc": sap.ui.getCore().chkItem[i].StLoc,
									"Batch": sap.ui.getCore().chkItem[i].Batch_New,
									"Vendrbatch": sap.ui.getCore().chkItem[i].VendorBatch,
									"MoveType": sap.ui.getCore().movement_type,
									"StckType": sap.ui.getCore().chkItem[i].StockType,
									"SpecStock": sap.ui.getCore().chkItem[i].SpecialStock,
									"Vendor": sap.ui.getCore().PO_HDR_set.Vendor,
									"ValType": sap.ui.getCore().chkItem[i].ValuationType,
									"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
									"EntryUom": sap.ui.getCore().chkItem[i].Uom,
									"PoNumber": sap.ui.getCore().chkItem[i].PoNumber,
									"PoItem": sap.ui.getCore().chkItem[i].ItemNo,
									"MvtInd": "B"
								};
								sap.ui.getCore().arr.push(sdata);
							}
						}
						/*	if mat is serialized specific*/
						else if (sap.ui.getCore().chkItem[i].SerialSpecified && sap.ui.getCore().Serial_manual) {
							var ItemNo = sap.ui.getCore().chkItem[i].MatdocItm;
							for (var j = 0; j < sap.ui.getCore().Serial_No.length; j++) {
								var bb = {
									"MatdocItm": ItemNo,
									"Serialno": sap.ui.getCore().Serial_No[j],
									"Uii": "12"
								};
								sap.ui.getCore().serial_NOM.push(bb);
							}
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StLoc,
								"Batch": sap.ui.getCore().chkItem[i].Batch_New,
								"Vendrbatch": sap.ui.getCore().chkItem[i].VendorBatch,
								"MoveType": sap.ui.getCore().movement_type,
								"StckType": sap.ui.getCore().chkItem[i].StockType,
								"SpecStock": sap.ui.getCore().chkItem[i].SpecialStock,
								"Vendor": sap.ui.getCore().PO_HDR_set.Vendor,
								"ValType": sap.ui.getCore().chkItem[i].ValuationType,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"PoNumber": sap.ui.getCore().chkItem[i].PoNumber,
								"PoItem": sap.ui.getCore().chkItem[i].ItemNo,
								"MvtInd": "B"
							};
							sap.ui.getCore().arr.push(sdata);
						} else if (sap.ui.getCore().chkItem[i].SerialSpecified && !sap.ui.getCore().Serial_manual) {
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StLoc,
								"Batch": sap.ui.getCore().chkItem[i].Batch_New,
								"Vendrbatch": sap.ui.getCore().chkItem[i].VendorBatch,
								"MoveType": sap.ui.getCore().movement_type,
								"StckType": sap.ui.getCore().chkItem[i].StockType,
								"SpecStock": sap.ui.getCore().chkItem[i].SpecialStock,
								"Vendor": sap.ui.getCore().PO_HDR_set.Vendor,
								"ValType": sap.ui.getCore().chkItem[i].ValuationType,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"PoNumber": sap.ui.getCore().chkItem[i].PoNumber,
								"PoItem": sap.ui.getCore().chkItem[i].ItemNo,
								"MvtInd": "B",
								//if mat is serial specific and serial number is auto than below filed should be taken
								"SerialnoAutoNumberassignment": true
							};
							sap.ui.getCore().arr.push(sdata);
						} else {
							var sdata = {
								"Material": sap.ui.getCore().chkItem[i].Material,
								"Plant": sap.ui.getCore().chkItem[i].Plant,
								"StgeLoc": sap.ui.getCore().chkItem[i].StLoc,
								"Batch": sap.ui.getCore().chkItem[i].Batch_New,
								"Vendrbatch": sap.ui.getCore().chkItem[i].VendorBatch,
								"MoveType": sap.ui.getCore().movement_type,
								"StckType": sap.ui.getCore().chkItem[i].StockType,
								"SpecStock": sap.ui.getCore().chkItem[i].SpecialStock,
								"Vendor": sap.ui.getCore().PO_HDR_set.Vendor,
								"ValType": sap.ui.getCore().chkItem[i].ValuationType,
								"EntryQnt": (sap.ui.getCore().chkItem[i].inp_qty).toString(),
								"EntryUom": sap.ui.getCore().chkItem[i].Uom,
								"PoNumber": sap.ui.getCore().chkItem[i].PoNumber,
								"PoItem": sap.ui.getCore().chkItem[i].ItemNo,
								"MvtInd": "B"
							};
							sap.ui.getCore().arr.push(sdata);
						}
					}
					var postEntry = {
						"PstngDate": PstngDate + "T00:00:00", // Today's date
						"DocDate": oDateFormat.format(new Date(DocDate)) + "T00:00:00", //planned del. date
						"RefDocNo": sap.ui.getCore().PoDeliveryNote, // delivery note
						"HeaderTxt": sap.ui.getCore().PoComment, // comment
						"GmCode": "01", // static fixed
						"MatItemRel": sap.ui.getCore().arr
					};
					if (sap.ui.getCore().serial_NOM !== "") {
						postEntry.MatGoodsRel = sap.ui.getCore().serial_NOM;
					}
					
					jQuery.sap.delayedCall(2000, null, function () {
					this.getView().setBusy(false);
						var dialog = new Dialog({
							title: "Success",
							type: "Message",
							state: "Success",
							content: new sap.m.Text({
								text: 'Document Posted 5000098325 Successfully.'
							}),
							beginButton: new Button({
								text: 'OK',
								press: function () {
									
									for (var i = 0; i < sap.ui.getCore().Items.length; i++) {
										for (var j = 0; j < sap.ui.getCore().chkItem.length; j++) {
											if (sap.ui.getCore().chkItem[j].Material === sap.ui.getCore().Items[i].Material) {
												var updatedQty = sap.ui.getCore().Items[i].OpenQuantity - sap.ui.getCore().chkItem[j].inp_qty;

												sap.ui.getCore().Items[i].OpenQuantity = updatedQty;
											}

										}
									}

									var data = [];
									for (var i = 0; i < sap.ui.getCore().chkItem.length; i++) {
										for (var j = 0; j < sap.ui.getCore().Items.length; j++)
											if (sap.ui.getCore().Items[j].Material === sap.ui.getCore().chkItem[i].Material) {
												data.push(sap.ui.getCore().Items[j]);
											}
									}

									var itemLength = sap.ui.getCore().Items.length - 1;
									//sap.ui.getCore().ResFilterData
									for (var j = data.length - 1; j >= 0; j--) {
										for (var k = itemLength; k >= 0; k--) {
											if (data[j].Material === sap.ui.getCore().Items[k].Material) {
												if (sap.ui.getCore().Items[k].OpenQuantity > 0) {
													sap.ui.getCore().ResFilterData[sap.ui.getCore().poIndex].items = sap.ui.getCore().Items;
													itemLength = itemLength - 1;
												} else {
													itemLength = itemLength - 1;
													var data1 = sap.ui.getCore().Items.splice(k, 1);
													sap.ui.getCore().Items = sap.ui.getCore().Items;
													sap.ui.getCore().ResFilterData[sap.ui.getCore().poIndex].items = sap.ui.getCore().Items;
												}
											}
										}
									}

									if (sap.ui.getCore().ResFilterData[sap.ui.getCore().poIndex].items.length === 0) {
										sap.ui.getCore().ResFilterData.splice(sap.ui.getCore().poIndex, 1);
									}

									// sap.ui.getCore().inBoundItem = that.dataDelete;
									// sap.ui.getCore().TfirstList = that.mainArr;
									dialog.close();
									view.getController().bindListItem();
									//sap.ui.getCore().busy_dialogRI.close();
									if (sap.ui.getCore().Items.length !== 0) {
										sap.ui.getCore().chkItem = [];
										view.getController().bindListItem();
									} else {
										sap.ui.getCore().chkItem = [];
										sap.ui.core.UIComponent.getRouterFor(that).navTo("GRMultplePOList", {});
										// util.navBack();
									}
									//	view.setBusy(true);
									dialog.close();

								}
							}),
							afterClose: function () {
								dialog.destroy();
								// sap.ui.getCore().busy_dialogPID.close();
							}
						});
						dialog.open();
					}.bind(this), null);
				

				} else {
					sap.m.MessageBox.alert("Please select atlease one item to post.");
					sap.ui.getCore().busy_dialogPID.close();
				}
			} catch (e) {
				console.log(e);
				sap.ui.getCore().busy_dialogPID.close();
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

		showError: function (msg, extInfo) {
			var message = msg;

			if (extInfo.message) {
				message = extInfo.message;
			}
			if (extInfo.response) {
				message = JSON.parse(extInfo.response.body).error.message.value;
			}
			var bCompact = !!this.getView().$().closest(".sapUiSizeCompact").length;
			MessageBox.alert(
				message, {
					details: extInfo,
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
			if (sap.ui.getCore().laserScan) {
				sap.ui.getCore().byId("SEARCHFIELD_PoItemDetail").setValue(barcode.split("/")[0]);
				sap.ui.getCore().PoItemsDetailThis.onSearch();
			} else {
				sap.ui.getCore().IBPoSearchThis.showAlert("Laser Scanning not enabled!");
			}
		},
		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.crave.bristlecone.view.GRPOItemDetails
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRPOItemDetails
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRPOItemDetails
		 */
		//	onExit: function() {
		//
		//	}

	});

});