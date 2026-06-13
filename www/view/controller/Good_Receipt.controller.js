sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"com/crave/bristlecone/utils/controlGenerator",
	"sap/ui/model/Filter",
	"com/crave/bristlecone/utils/util",
	"sap/m/MessageBox",
	"sap/ui/model/json/JSONModel",
	"com/crave/bristlecone/utils/MatDialog",
	"sap/m/Dialog"
], function (Controller, controlGenerator, Filter, util, MessageBox, JSONModel, MatDialog, Dialog) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.Good_Receipt", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.Good_Receipt
		 */
		onInit: function () {
			var that = this;

			var oModel = new sap.ui.model.json.JSONModel("./model/data.json");
			oModel.attachRequestCompleted(null, function (obj) {

				this.getOwnerComponent().setModel(oModel, "VendorModel");

				this.notificationTable();
				this.handleValueVanderHelp();
			}.bind(this), null);
			this.getOwnerComponent().setModel(oModel, "VendorModel");
			sap.ui.getCore().Vendordata = this.getOwnerComponent().getModel("VendorModel").getData().VendorArr;
			var data = this.getOwnerComponent().getModel("VendorModel").getData().VendorArr;
			var vendorList = new JSONModel({
				vendorList: data
			});
			this.getView().setModel(vendorList, "vendorList");
			var data = this.getOwnerComponent().getModel("VendorModel").getData().oStorageLocationG;
			var locationList = new JSONModel({
				locationList: data
			});
			this.getView().setModel(locationList, "locationList");
			this.getOwnerComponent().getRouter().getRoute("Good_Receipt").attachPatternMatched(this.onRouteMatched, this);
			sap.ui.getCore().ListOfBtchTPData = {};

			this.getView().addEventDelegate({

				onAfterShow: function () {
					this.tableBinding();
				}
			}, this);
			this.bindTableTemplate();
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
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				document.addEventListener("deviceready", jQuery.proxy(this.scanerFunction, this), false);
			}
			this.onBind();
		},
		onRefreshPO: function () {
			var view = this.getView();
			view.byId("inp_ponum_ibposearch").setValue("");
			view.byId("inp_Vendor_ibposearch").setValue(null);
			view.byId("inp_Vendor_ibposearch").setSelectedKey(null);
		},
		goback: function () {
			this.onRefreshPO();
			this.byId("PNL_PO").setExpanded(false);
			this.byId("PNL_NOPO").setExpanded(false);
			this.byId("PNL_ID").setExpanded(false);
			this.byId("PNL_RES").setExpanded(false);
			if (window.plugins.intentShim) {
				window.plugins.intentShim.unregisterBroadcastReceiver();
			}
			sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu");
		},
		onBind: function () {

			var newDt = new Date();
			var dif = newDt.getDate() - 2;
			var dayBefore = new Date(newDt.setDate(dif));
			var todaysDt = new Date();
			this.getView().byId("DP_From_ibposearch").setDateValue(dayBefore);
			this.getView().byId("DP_To_ibposearch").setDateValue(todaysDt);
			this.getView().byId("DP_NOPO_PD").setDateValue(todaysDt);
			this.getView().byId("DP_NOPO_DD").setDateValue(todaysDt);
			this.getView().byId("INP_NOPO_PLNT").setText("0001");
			this.getView().byId("DP_From_idsearch").setDateValue(dayBefore);
			this.getView().byId("DP_To_idsearch").setDateValue(todaysDt);
			this.getView().byId("DP_RES_CF").setDateValue(dayBefore);
			this.getView().byId("DP_RES_CT").setDateValue(todaysDt);

		},
		onSearch: function () {
			var that = this;
			var oJsonModel = new sap.ui.model.json.JSONModel({
				oStorageLocationG: this.getOwnerComponent().getModel("VendorModel").getData().oStorageLocationG

			});
			//	oJsonModel.setSizeLimit(oResponse.results.length);
			that.getOwnerComponent().setModel(oJsonModel, "oStorageLocationG");
			var view = this.getView();
			var data = that.getOwnerComponent().getModel("VendorModel").getData().PONumber;
			var selectedPo = view.byId("inp_ponum_ibposearch").getValue();
			sap.ui.getCore().IBPOselectedPo = view.byId("inp_ponum_ibposearch");
			var vendor = view.byId("inp_Vendor_ibposearch").getValue();
			sap.ui.getCore().selectedPoVendor = view.byId("inp_Vendor_ibposearch").getValue();

			var fromDate = view.byId("DP_From_ibposearch").getValue();
			var toDate = view.byId("DP_To_ibposearch").getValue();

			data = [];
			var arr = that.getOwnerComponent().getModel("VendorModel").getData().PONumber;
			var endDate, startDate2;
			for (var i in arr) {
				endDate = arr[i].CreatedOn.slice(6, 19);
				startDate2 = arr[i].CreatedOn.slice(6, 19);
				if (startDate2 >= new Date(fromDate) && endDate <= new Date(toDate)) {
					data.push(arr[i]);
				}
			}

			if (selectedPo !== "" || sap.ui.getCore().selectedPoVendor !== "") {
				sap.ui.getCore().ResFilterData = data.filter(function (item) {
					return (item.PoNumber === selectedPo && item.Vendor === vendor);
				});

			} else {
				sap.ui.getCore().ResFilterData = data;
			}
			if (sap.ui.getCore().ResFilterData.length === 0) {
				MessageBox.show("No Data Found");
			} else {
				sap.ui.core.UIComponent.getRouterFor(that).navTo("GRMultplePOList");
			}
		},
		handleValueHelp: function (oEvent) {
			var oCntrol = oEvent.getSource();
			var oDialog = MatDialog.fnOpenMatDialog(function (evnt) {
				var oSelectedMat = evnt.getSource().getTitle();
				var isCustAdded = oCntrol.getCustomData().map(function (custData) {
					return custData.getProperty("key") === "_IsValid";
				});
				if (isCustAdded.indexOf(true) === -1) {
					oCntrol.data("_IsValid", true);
				}
				oCntrol.setSelectedKey(oSelectedMat);
				oCntrol._$input.val(oSelectedMat);
				if (jQuery.device.is.phone) {
					oCntrol.fireChange();
				}

				evnt.getSource().getParent().getParent().close();
				evnt.getSource().getParent().getParent().destroy();
			});
			this.getView().addDependent(oDialog);
			oDialog.open();
		},
		handleValueVanderHelp: function (oEvent) {
			var that = this;
			var data = this.getOwnerComponent().getModel("VendorModel").getData().VendorArr;
			var vendorList = new JSONModel({
				vendorList: data
			});
			this.getView().setModel(vendorList, "vendorList");
			var oControl = oEvent.getSource();
			var oSelectDialog = new sap.m.Dialog({
				title: "Select Vendor",
				subHeader: new sap.m.Bar({
					contentMiddle: new sap.m.SearchField({
						search: function (oEvent) {
							var oList = oEvent.getSource().getParent().getParent().getContent()[0];
							var oQuery = oEvent.getParameter("query");
							var oFilter = [new sap.ui.model.Filter("Vendor", "Contains", oQuery),
								new sap.ui.model.Filter("VendorName", "Contains", oQuery)
							];

							var oFilters = new sap.ui.model.Filter(oFilter);
							oList.getBinding("items").filter(oFilters);
						}
					})
				}),
				content: new sap.m.List({
					growing: true,
					growingThreshold: 100,
					items: {
						path: "vendorList>/vendorList",
						template: new sap.m.StandardListItem({
							title: "{vendorList>Vendor}",
							description: "{vendorList>Vendor}",
							type: "Active",
							press: function (oEvent) {
								var oTitle = oEvent.getSource().getTitle();
								//oControl.setSelectedKey(oTitle);
								oControl._$input.val(oTitle);
								oEvent.getSource().getParent().getParent().close();
								oEvent.getSource().getParent().getParent().destroy();

							}
						})
					}
				}),
				beginButton: new sap.m.Button({
					text: "Close",
					press: function (oEvent) {
						oEvent.getSource().getParent().close();
						oEvent.getSource().getParent().destroy();
					}
				})
			});
			this.getView().addDependent(oSelectDialog);
			oSelectDialog.open();
		},
		onSearchID: function () {
			var that = this;
			var view = this.getView();
			//	var data = that.getOwnerComponent().getModel("VendorModel").getData().TfirstList;
			var InbDel = that.getView().byId("inp_idnum_search").getValue();
			var InbDelMtr = view.byId("inp_idMtr_search").getValue();
			var PurchDocNum = view.byId("inp_podocnum_ibposearch").getValue();
			var Vendor = view.byId("inp_Vendor_idsearch").getValue();

			var fromDate = view.byId("DP_From_idsearch").getValue();
			var toDate = view.byId("DP_To_idsearch").getValue();

			var data = [];
			var arr = that.getOwnerComponent().getModel("VendorModel").getData().TfirstList;
			var endDate, startDate2;
			for (var i in arr) {
				endDate = arr[i].CreatedOn.slice(6, 19);
				startDate2 = arr[i].CreatedOn.slice(6, 19);
				if (startDate2 >= new Date(fromDate) && endDate <= new Date(toDate)) {
					data.push(arr[i]);
				}
			}

			if (InbDel !== "" || InbDelMtr !== "") {
				if (InbDel !== "" && InbDelMtr !== "") {
					sap.ui.getCore().TfirstList = arr.filter(function (item) {
						return (item.Delivery === InbDel && item.Material === InbDelMtr);
					});
				} else if (InbDelMtr !== "") {
					sap.ui.getCore().TfirstList = arr.filter(function (item) {
						return (item.Material === InbDelMtr);
					});
				} else {
					sap.ui.getCore().TfirstList = arr.filter(function (item) {
						return (item.Delivery === InbDel);
					});
				}

			} else {
				data = data.filter(function (e) {
					return e.items.length !== 0;
				});
				sap.ui.getCore().TfirstList = data;
			}

			if (sap.ui.getCore().TfirstList.length === 0) {
				MessageBox.show("No Data Found");
			} else {
				sap.ui.core.UIComponent.getRouterFor(that).navTo("GRInboundDelivery", {});
			}
		},
		onRefreshReservation: function () {
			var view = this.getView();
			view.byId("INP_RES_NUM").setValue("");
			//view.byId("inp_Mtr_ibposearch").setValue("");
			view.byId("INP_RES_MAT").setValue(null);
			view.byId("INP_RES_PLNT").setValue(null);
			view.byId("INP_RES_OF").setValue(null);
			view.byId("INP_RES_OT").setValue(null);
		},
		onRefreshInbound: function () {
			var view = this.getView();
			view.byId("inp_idnum_search").setValue("");
			//view.byId("inp_Mtr_ibposearch").setValue("");
			view.byId("inp_idMtr_search").setValue(null);
			view.byId("inp_podocnum_ibposearch").setValue(null);
			view.byId("inp_Vendor_idsearch").setValue(null);
		},
		onSearchRES: function () {
			var that = this;
			var view = this.getView();
			var data = that.getOwnerComponent().getModel("VendorModel").getData().Reservation1;
			var selectedRes = that.getView().byId("INP_RES_NUM").getValue();
			sap.ui.getCore().selectedResMtr = view.byId("INP_RES_MAT").getValue();
			sap.ui.getCore().selectedResPlant = view.byId("INP_RES_PLNT").getValue();
			var fromDate = view.byId("DP_RES_CF").getValue();
			var toDate = view.byId("DP_RES_CT").getValue();

			data = [];
			var arr = that.getOwnerComponent().getModel("VendorModel").getData().Reservation1;
			var endDate, startDate2;
			for (var i in arr) {
				endDate = arr[i].CreatedOn.slice(6, 19);
				startDate2 = arr[i].CreatedOn.slice(6, 19);
				if (startDate2 >= new Date(fromDate) && endDate <= new Date(toDate)) {
					data.push(arr[i]);
				}
			}

			if (selectedRes !== "" || sap.ui.getCore().selectedResMtr !== "" || sap.ui.getCore().selectedResPlant !== "") {
				sap.ui.getCore().ResFilterData = arr.filter(function (item) {
					return (item.ReserveNo === selectedRes || item.Material === sap.ui.getCore().selectedResMtr);
				});

				selectedRes = "";
				sap.ui.getCore().selectedResMtr = "";
				sap.ui.getCore().selectedResPlant = "";
			} else {
				data = data.filter(function (e) {
					return e.items.length !== 0;
				});
				sap.ui.getCore().ResFilterData = data;
			}

			if (sap.ui.getCore().ResFilterData.length === 0) {
				MessageBox.show("No Data Found");
			} else {
				sap.ui.core.UIComponent.getRouterFor(that).navTo("GRReservation", {});
			}
		},

		notificationTable: function () {
			var that = this;
			var view = that.getView();
			var oModel = view.getModel();
			var oTable = view.byId("TBL_NOPO");
			oTable.setBusy(true);

			oTable.setBusy(false);
			var oMaterial = that.getOwnerComponent().getModel("VendorModel").getData().tableMaterial;
			var oJsomModel = new sap.ui.model.json.JSONModel({
				ListOfMaterialSet: oMaterial
			});
			var oJsomModel2 = new sap.ui.model.json.JSONModel({
				ListOfMaterialSet1: oMaterial
			});

			//oJsomModel.setSizeLimit(sap.ui.getCore().ListOfMaterialSetData.length);
			that.getView().setModel(oJsomModel, "ListOfMaterialSet");
			that.getOwnerComponent().setModel(oJsomModel2, "ListOfMaterialSet1");

			//this.tableBinding();
		},

		tableBinding: function () {
			sap.ui.getCore().getconfigSettingSet = {
				"StrLoc": "0001",
				"Wm": true,
				"Im": false,
				"UserId": "SAPUSER",
				"PurchOrg": "0001",
				"PurchGrp": "001",
				"Plant": "0001",
				"Vendor": "VENDOR",
				"Warehouse": "001",
				"ShipPt": "0001",
				"RecvPt": "001",
				"CameraScan": true,
				"RfidScan": false,
				"LaserScan": true
			};

			var that = this;
			var view = that.getView();
			var oNotificationTable = view.byId("TBL_NOPO");
			sap.ui.getCore().Arr = [{
				"Material": "",
				"MatDecs": "",
				"EntryQty": "",
				"EntryUom": "",
				"Batch": "",
				"StrLoc": sap.ui.getCore().getconfigSettingSet.StrLoc,
				// sap.ui.getCore().getconfigSettingSet.StrLoc,
				"Vendor": "",
				// sap.ui.getCore().getconfigSettingSet.Vendor,
				"SpecialStock": sap.ui.getCore().getconfigSettingSet.Vendor,
				"GLAccount": "",
				"StockType": "",
				"ManDate": "",
				"serialNo": "1"
			}];
			var TableData = new JSONModel();
			TableData.setData({
				modelData: sap.ui.getCore().Arr
			});
			oNotificationTable.setModel(TableData, "modelData");
		},

		onMaterialSelection: function (oEvt) {
			var that = this;
			var oJsonModel = new sap.ui.model.json.JSONModel({
				oStorageLocationG: this.getOwnerComponent().getModel("VendorModel").getData().oStorageLocationG

			});
			//	oJsonModel.setSizeLimit(oResponse.results.length);
			that.getOwnerComponent().setModel(oJsonModel, "oStorageLocationG");
			var isCustAdded = oEvt.getSource().getCustomData().map(function (custData) { //when new row is add while rerandering input suggesstion trigger change again to avoid it
				return custData.getProperty("key") === "_IsValid";
			});
			if (isCustAdded.indexOf(true) !== -1) {
				var oSorce = oEvt.getSource();
				var value = oSorce.getSelectedKey() === "" ? oSorce.getValue() : oSorce.getSelectedKey();
				var that = this;
				oSorce.getParent().setSelected(true);
				var view = that.getView();
				var oModel = view.getModel();
				var oSelectedMatItem = oSorce.getSuggestionItemByKey(value).getBindingContext("ListOfMaterialSet1").getObject();
				oEvt.getSource().getParent().getCells()[2].setText(oSelectedMatItem.MatDecs);
				oEvt.getSource().getParent().getCells()[7].setValue(oSelectedMatItem.Uom);
				sap.ui.getCore().batchSpecification = oSelectedMatItem.BatchSpecified;
				sap.ui.getCore().SerialSpc = oSelectedMatItem.SerialSpc;
				var oBatchCntrol = oEvt.getSource().getParent().getCells()[3];
				if (sap.ui.getCore().SerialSpc === true) {
					oBatchCntrol.setEnabled(false);
				} else {
					oBatchCntrol.setEnabled(false);
				}

				if (oSelectedMatItem.batchB === false) {
					oBatchCntrol.setEnabled(false);
					oBatchCntrol.setValue("");
					oBatchCntrol.setSelectedKey(null);
				} else {

					oBatchCntrol.setEnabled(true);
					oBatchCntrol.setSelectedKey(null);
					if (sap.ui.getCore().ListOfBtchTPData.hasOwnProperty(value)) {
						oBatchCntrol.bindItems("ListOfBtchTPSet>/ListOfBtchTPSet/" + value, new sap.ui.core.ListItem({
							key: "{ListOfBtchTPSet>Batch}",
							text: "{ListOfBtchTPSet>Batch}"
						}));
					} else {
						oBatchCntrol.setBusy(true);
						//oModel.read(sap.ui.getCore().btchTP, null, null, true, 
						{
							oBatchCntrol.setBusy(false);
							sap.ui.getCore().ListOfBtchTPData[value] = oSorce.getSuggestionItemByKey(value).getBindingContext("ListOfMaterialSet1").getObject()
								.batch;
							// sap.ui.getCore().ListOfBtchTPData[value] = oResponse.results;
							that.getView().setModel(new sap.ui.model.json.JSONModel({
								ListOfBtchTPSet: sap.ui.getCore().ListOfBtchTPData
							}), "ListOfBtchTPSet");
							//Binddata to combobox

							oBatchCntrol.bindItems("ListOfBtchTPSet>/ListOfBtchTPSet/" + value, new sap.ui.core.ListItem({
								key: "{ListOfBtchTPSet>Batch}",
								text: "{ListOfBtchTPSet>Batch}"
							}));

						}

					}
				}
			}

		},

		//////////////////////////////Add////////////////////////////
		OnAdd: function (oEvent) {
			var i = sap.ui.getCore().Arr.length + 1;
			var oNotificationTable = this.getView().byId("TBL_NOPO");
			var modelDt = oNotificationTable.getModel("modelData");
			modelDt.getData().modelData.push({
				"Material": "",
				"MatDecs": "",
				"EntryQty": "",
				"EntryUom": "",
				"Batch": "",
				"StrLoc": sap.ui.getCore().getconfigSettingSet.StrLoc,
				"Vendor": sap.ui.getCore().getconfigSettingSet.Vendor,
				"SpecialStock": "",
				"GLAccount": "",
				"StockType": "",
				"ManDate": "",
				"serialNo": "" + i + ""
			});
			modelDt.refresh();
		},
		//////////////////////////////Remove////////////////////////////
		OnRemove: function (oEvent) {
			var updatedArr = [];
			var selectedIndex = [];
			var view = this.getView();
			var oNotificationTable = view.byId("TBL_NOPO");
			var TableData = new JSONModel();
			var selectedPath = oNotificationTable.getSelectedContextPaths();
			for (var k = 0; k < selectedPath.length; k++) {
				selectedIndex.push(selectedPath[k].slice(11));
			}
			for (var i = 0; i < selectedIndex.length; i++) {
				delete sap.ui.getCore().Arr[selectedIndex[i]];
			}
			i = 0;
			sap.ui.getCore().Arr.filter(function (items) {
				updatedArr.push(items);
				i = i + 1;
				items.serialNo = i;
			});
			sap.ui.getCore().Arr = updatedArr;
			if (sap.ui.getCore().Arr.length === 0) {
				i = sap.ui.getCore().Arr.length + 1;
				sap.ui.getCore().Arr.push({
					"Material": "",
					"MatDecs": "",
					"EntryQty": "",
					"EntryUom": "",
					"Batch": "",
					"StrLoc": sap.ui.getCore().getconfigSettingSet.StrLoc,
					"Vendor": sap.ui.getCore().getconfigSettingSet.Vendor,
					"SpecialStock": "",
					"GLAccount": "",
					"StockType": "",
					"ManDate": "",
					"serialNo": "" + i + ""
				});
				TableData.setData({
					modelData: sap.ui.getCore().Arr
				});
				oNotificationTable.setModel(TableData, "modelData");
			} else {
				TableData = new JSONModel();
				TableData.setData({
					modelData: sap.ui.getCore().Arr
				});
				oNotificationTable.setModel(TableData, "modelData");
			}
		},

		onConfirm: function () {
			try {
				var that = this;
				var items = sap.ui.getCore().ListOfMaterialSetData;
				var selectedIndex = [];
				var view = that.getView();
				var oModel = view.getModel();
				var oNotificationTable = view.byId("TBL_NOPO");
				var selectedPath = oNotificationTable.getSelectedContextPaths();
				if (selectedPath === undefined) {
					sap.ui.getCore().busy_dialogIGI.close();
					sap.m.MessageBox.alert("Please select atlease one item to post.");
				} else {
					for (var k = 0; k < selectedPath.length; k++) {
						selectedIndex.push(selectedPath[k].slice(11));
					}
				}
				if (selectedIndex.length !== 0) {

					for (var i in selectedIndex) {
						if (oNotificationTable.getAggregation("items")[selectedIndex[i]].getCells()[1].getValue() == "") {
							sap.m.MessageBox.error("Enter Material");
							return;
						}
						if (oNotificationTable.getAggregation("items")[selectedIndex[i]].getCells()[3].getEnabled() == true) {
							if (oNotificationTable.getAggregation("items")[selectedIndex[i]].getCells()[3].getValue() == "") {
								sap.m.MessageBox.error("Enter Batch");
								return;;
							}
						}
						if (oNotificationTable.getAggregation("items")[selectedIndex[i]].getCells()[4].getValue() == "") {
							sap.m.MessageBox.error("Enter Storage Location");
							return;
						}
						if (oNotificationTable.getAggregation("items")[selectedIndex[i]].getCells()[5].getValue() == "") {
							sap.m.MessageBox.error("Enter Vendor");
							return;
						}
						if (oNotificationTable.getAggregation("items")[selectedIndex[i]].getCells()[6].getValue() == "") {
							sap.m.MessageBox.error("Enter Quantity");
							return;
						}

					}
				}
				var data = oNotificationTable.getModel("modelData").getData().modelData;
				var batchChanges = [];
				sap.ui.getCore().arr = [];
				sap.ui.getCore().serial_NOM = [];
				var MovType = "501";
				var PstngDate = view.byId("DP_NOPO_PD").getValue();
				var DocDate = view.byId("DP_NOPO_DD").getValue();
				if (selectedIndex.length !== 0) {
					this.getView().setBusy(true);
					if (this.getOwnerComponent().getModel("tblData") !== undefined) {
						this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel(data), "tblData");
					} else {
						var model = this.getOwnerComponent().getModel("tblData").getData();
						model.push(data);
						this.getOwnerComponent().getModel("tblData").refresh();
					}
					jQuery.sap.delayedCall(1000, null, function () {
						this.getView().setBusy(false);
						var dialog = new Dialog({
							title: "Success",
							type: "Message",
							state: "Success",
							content: new sap.m.Text({
								text: "Document Posted 5000034275 successfully."
							}),
							beginButton: new sap.m.Button({
								text: 'OK',
								press: function () {
									dialog.close();
									view.getController().OnRemove();
								}
							}),
							afterClose: function () {
								dialog.destroy();
							}
						});
						dialog.open();
					}.bind(this), null);

				} else {
					sap.m.MessageBox.alert("Please select atlease one item to post.");
				}
			} catch (e) {
				console.log(e);
			}
		},
		bindTableTemplate: function () {
			var that = this;

			// Storage to Storage table
			var oSTSLTbl = this.getView().byId("TBL_NOPO");
			oSTSLTbl.addStyleClass("sapUiSizeCompact");
			oSTSLTbl.bindAggregation("items", "modelData>/modelData", function (sid, context) {
				var obj = context.getObject();
				var oMatForPath = obj === undefined ? "NoData" : obj.Material;
				return new sap.m.ColumnListItem({
					cells: [
						new sap.m.Text({
							text: "{modelData>serialNo}"
						}),
						new sap.m.Input({
							type: "Text",
							selectedKey: "{modelData>Material}",
							change: function (oevent) {
								that.onMaterialSelection(oevent);
							},
							showValueHelp: true,
							valueHelpOnly: true,
							showSuggestion: true,
							valueHelpRequest: function (oevent) {
								that.handleValueHelp(oevent);
							},
							suggestionItems: {
								path: "ListOfMaterialSet1>/ListOfMaterialSet1",
								template: new sap.ui.core.Item({
									key: "{ListOfMaterialSet1>Material}",
									text: "{ListOfMaterialSet1>Material}"
								})
							}
						}),
						new sap.m.Text({
							text: "{modelData>MatDecs}"
						}).addStyleClass("sapUiSmallMargin"),
						new sap.m.ComboBox({
							width: "100%",
							showSecondaryValues: true,
							enabled: "{modelData>isBatchSrcSpeci}",
							selectedKey: "{modelData>Batch}",
							//selectionChange:that.onBatchSelect,
							items: {
								path: "ListOfBtchTPSet>/ListOfBtchTPSet/" + oMatForPath,
								templateShareable: true,
								template: new sap.ui.core.ListItem({
									key: "{ListOfBtchTPSet>Batch}",
									text: "{ListOfBtchTPSet>Batch}"
								})
							}
						}),
						new sap.m.ComboBox({
							showSecondaryValues: true,
							width: "100%",

							items: {
								path: "oStorageLocationG>/oStorageLocationG",
								templateShareable: true,
								template: new sap.ui.core.ListItem({
									key: "{oStorageLocationG>StrLoc}",
									text: "{oStorageLocationG>StrLoc}",
									additionalText: "{oStorageLocationG>StrLocDesc}"
								})
							}
						}),
						new sap.m.Input({
							type: "Text",
							value: "{modelData>Vendor}",
							showValueHelp: true,
							valueHelpOnly: true,
							showSuggestion: true,
							valueHelpRequest: function (oevent) {
								that.handleValueVanderHelp1(oevent);
							},
							suggestionItems: {
								path: "ListOfVendorSet>/ListOfVendorSet",
								template: new sap.ui.core.Item({
									key: "{ListOfVendorSet>Vendor}",
									text: "{ListOfVendorSet>Vendor}"
								})
							}
						}),

						new sap.m.Input({
							value: "{modelData>EntryQty}"
						}),
						new sap.m.Input({
							editable: false,
							value: "{modelData>EntryUom}"
						}),

					]
				});

			});

		},
		handleValueVanderHelp1: function (oEvent) {
			var that = this;
			var data = oEvent.getSource().getModel("vendorList").getData().vendorList;
			var vendorList = new JSONModel({
				vendorList: data
			});
			oEvent.getSource().setModel(vendorList, "vendorList");
			var oControl = oEvent.getSource();
			var oSelectDialog = new sap.m.Dialog({
				title: "Select Vendor",
				subHeader: new sap.m.Bar({
					contentMiddle: new sap.m.SearchField({
						search: function (oEvent) {
							var oList = oEvent.getSource().getParent().getParent().getContent()[0];
							var oQuery = oEvent.getParameter("query");
							var oFilter = [new sap.ui.model.Filter("Vendor", "Contains", oQuery),
								new sap.ui.model.Filter("VendorName", "Contains", oQuery)
							];

							var oFilters = new sap.ui.model.Filter(oFilter);
							oList.getBinding("items").filter(oFilters);
						}
					})
				}),
				content: new sap.m.List({
					growing: true,
					growingThreshold: 100,
					items: {
						path: "vendorList>/vendorList",
						template: new sap.m.StandardListItem({
							title: "{vendorList>Vendor}",
							description: "{vendorList>Vendor}",
							type: "Active",
							press: function (oEvent) {
								var oTitle = oEvent.getSource().getTitle();
								//oControl.setSelectedKey(oTitle);
								oControl._$input.val(oTitle);
								oEvent.getSource().getParent().getParent().close();
								oEvent.getSource().getParent().getParent().destroy();

							}
						})
					}
				}),
				beginButton: new sap.m.Button({
					text: "Close",
					press: function (oEvent) {
						oEvent.getSource().getParent().close();
						oEvent.getSource().getParent().destroy();
					}
				})
			});
			this.getView().addDependent(oSelectDialog);
			oSelectDialog.open();
		},
		onExpand: function (oEvent) {
			var pnlPO = this.byId("PNL_PO");
			var pnlNOPO = this.byId("PNL_NOPO");
			var pnlSTO = this.byId("PNL_STO");
			var pnlID = this.byId("PNL_ID");
			var pnlRES = this.byId("PNL_RES");
			var id = oEvent.getParameter("id").split("--")[1];
			var isExpTrue = oEvent.getParameter("expand");
			if (!isExpTrue) {
				if (id === "PNL_PO") {
					this.onRefreshPO();
				}
				return;
			}
			switch (id) {
			case "PNL_PO":
				pnlPO.setExpanded(true);
				pnlNOPO.setExpanded(false);
				pnlID.setExpanded(false);
				pnlRES.setExpanded(false);
				break;
			case "PNL_NOPO":
				pnlPO.setExpanded(false);
				pnlNOPO.setExpanded(true);
				pnlID.setExpanded(false);
				pnlRES.setExpanded(false);
				break;

			case "PNL_ID":
				pnlID.setExpanded(true);
				pnlRES.setExpanded(false);
				pnlPO.setExpanded(false);
				pnlNOPO.setExpanded(false);
				break;
			case "PNL_RES":
				pnlID.setExpanded(false);
				pnlRES.setExpanded(true);
				pnlPO.setExpanded(false);
				pnlNOPO.setExpanded(false);
				break;
			}
		},
		onBar_PoNo: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.split("/")[0];
						view.byId("inp_ponum_ibposearch").setValue(res);
						res = "";
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		onBar_IDNo: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.replace(/(\r\n|\n|\r)/gm, "");
						view.byId("inp_idnum_search").setValue(res);
						res = "";
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		onBar_IDMatNo: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.split("/")[0];
						view.byId("inp_idMtr_search").setValue(res);
						res = "";
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		onBar_RESNo: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.split("/")[0];
						view.byId("INP_RES_NUM").setValue(res);
						res = "";
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		onBar_RESMatNo: function () {
			var view = this.getView();
			if (sap.ui.Device.system.phone) {
				cordova.plugins.barcodeScanner.scan(function (result) {
					var res = result.text;
					if (res !== null) {
						res = res.split("/")[0];
						view.byId("INP_RES_MAT").setValue(res);
						res = "";
					}
				});
			} else {
				MessageBox.alert("Barcode Scanner is only for Mobile Device.");
			}

		},
		mySwitchFunction: function (data) {
			if (this.getView().byId("PNL_PO").getExpanded()) {
				this.getlaserBarcodeValue(data);
			}
			if (this.getView().byId("PNL_STO").getExpanded()) {
				this.stoLaserScan(data);
			}
			if (this.getView().byId("PNL_ID").getExpanded()) {
				this.fResLeserScan(data, "PNL_ID");
			}
			if (this.getView().byId("PNL_RES").getExpanded()) {
				this.fResLeserScan(data, "PNL_RES");
			}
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
									this.mySwitchFunction(oResult);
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

				sap.ui.getCore().IBPS_laserValue = barcode;
				var PoNo = sap.ui.getCore().byId("inp_ponum_ibposearch").getValue();

				if (this.getView().byId("inp_ponum_ibposearch").getDomRef().className.split(" ").indexOf("sapMInputFocused") !== -1) {
					this.getView().byId("inp_ponum_ibposearch").setValue(barcode);
					return;
				}

				if (PoNo === "") {
					sap.ui.getCore().byId("inp_ponum_ibposearch").setValue(sap.ui.getCore().IBPS_laserValue);
				}
			} else {
				sap.ui.getCore().IBPoSearchThis.showAlert("Please select laser mode laser scan");
			}
		},
		stoLaserScan: function (Value) {

			if (this.getView().byId("inptPurOrdFrm").getDomRef().className.split(" ").indexOf("sapMInputFocused") !== -1) {
				this.getView().byId("inptPurOrdFrm").setValue(Value);
				return;
			}
			if (this.getView().byId("inptPurOrdto").getDomRef().className.split(" ").indexOf("sapMInputFocused") !== -1) {
				this.getView().byId("inptPurOrdto").setValue(Value);
				return;
			}

			var oSerchModel = this.getOwnerComponent().getModel("stoSearch");
			if (!oSerchModel.getData().stoSearch[0].poFrom) {
				oSerchModel.getData().stoSearch[0].poFrom = Value;
				oSerchModel.refresh();
				return;
			}
			if (!oSerchModel.getData().stoSearch[0].poTo) {
				oSerchModel.getData().stoSearch[0].poTo = Value;
				oSerchModel.refresh();
				return;
			}
			if (!oSerchModel.getData().stoSearch[0].otDlvryFrom) {
				oSerchModel.getData().stoSearch[0].otDlvryFrom = Value;
				oSerchModel.refresh();
				return;
			}
			if (!oSerchModel.getData().stoSearch[0].otDlvryTo) {
				oSerchModel.getData().stoSearch[0].otDlvryTo = Value;
				oSerchModel.refresh();
				return;
			}
			if (!oSerchModel.getData().stoSearch[0].material) {
				oSerchModel.getData().stoSearch[0].material = Value;
				oSerchModel.refresh();
				return;
			}

		},
		fResLeserScan: function (scanValue, type) {

			if (type === "PNL_ID") {
				var oInbndDlry = this.byId("inp_idnum_search");
				if (!oInbndDlry.getValue()) {
					oInbndDlry.setValue(scanValue);
				} else {
					this.byId("inp_idMtr_search").setValue(scanValue);
				}
			}
			if (type === "PNL_RES") {
				var oINP_RES_NUM = this.byId('INP_RES_NUM');
				if (!oINP_RES_NUM.getValue()) {
					oINP_RES_NUM.setValue(scanValue);
				} else {
					this.byId("INP_RES_MAT").setValue(scanValue);
				}
			}
		},
		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.crave.bristlecone.view.Good_Receipt
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.Good_Receipt
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.Good_Receipt
		 */
		//	onExit: function() {
		//
		//	}

	});

});