sap.ui.define([
	"sap/ui/core/mvc/Controller"
], function (Controller) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GRInboundDeliveryItemDtl", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItemDtl
		 */
		onInit: function () {
			sap.ui.getCore().InbDelItmDetThis = this;
			sap.ui.getCore().InbDelItmDtlFlag = true;
			sap.ui.getCore().Serial_manual = false;
			sap.ui.getCore().Serial_No = [];
			sap.ui.core.UIComponent.getRouterFor(this).attachRoutePatternMatched(this.onRouteMatched, this);
		},
			onNav:function(){
			this.getOwnerComponent().getRouter(this).navTo("GRInboundDeliveryItem");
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
			if (sap.ui.getCore().InbDelItmDtlFlag) {
				this.bindData();
				sap.ui.getCore().InbDelItmDtlFlag = true;
			}
		},
		bindData: function () {
			var that = this;
			var view = that.getView();
			var unit = "EA";
			var InbDelItmDetData = sap.ui.getCore().selectedInbDelItem;
			var IdQuantity = com.crave.bristlecone.utils.Formatter.filterInt(InbDelItmDetData.IdQuantity) + "  " + unit;
			var OpenQuantity = com.crave.bristlecone.utils.Formatter.filterInt(InbDelItmDetData.OpenQuantity) + "  " + unit;

			var oDateFormat = sap.ui.core.format.DateFormat.getDateInstance({
				pattern: "yyyy-MM-dd"
			});

			view.byId("InbDID_ItmNo").setText(InbDelItmDetData.ItemNo);
			view.byId("InbDID_PLNT").setText(InbDelItmDetData.Plant);
			view.byId("InbDID_Loc").setText(InbDelItmDetData.StLoc);
			view.byId("InbDID_Mat").setText(InbDelItmDetData.Material);
			view.byId("InbDID_Desc").setText(InbDelItmDetData.MaterialDes);
			view.byId("InbDID_MT").setText(sap.ui.getCore().movement_type);
			view.byId("InbDID_InbQty").setText(IdQuantity);
			view.byId("InbDID_AvQty").setText(OpenQuantity);
			view.byId("InbDID_Qty").setValue(InbDelItmDetData.inp_qty);
			view.byId("InbDID_Sled").setText(InbDelItmDetData.Sled !== null ? oDateFormat.format(InbDelItmDetData.Sled) : "");

			// if (InbDelItmDetData.BatchSpecified) {
			// 	view.byId("HBX_InbDID_Batch").setVisible(true);
			// 	view.byId("InbDID_BTCH").setText(InbDelItmDetData.Batch);
			// } else {
			// 	view.byId("HBX_InbDID_Batch").setVisible(false);
			// }
			// if (InbDelItmDetData.VendorBatch !== "") {
			// 	view.byId("HBX_InbDID_VBatch").setVisible(true);
			// 	view.byId("InbDID_VBatch").setText(InbDelItmDetData.Batch);
			// } else {
			// 	view.byId("HBX_InbDID_VBatch").setVisible(false);
			// }
			// if (InbDelItmDetData.ValInd) {
			// 	view.byId("HBX_InbDID_ValTyp").setVisible(true);
			// 	view.byId("InbDID_ValTyp").setText(InbDelItmDetData.Batch);
			// } else {
			// 	view.byId("HBX_InbDID_ValTyp").setVisible(false);
			// }

			// sap.ui.getCore().busy_dialogInbDelItm.close();
		},

		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItemDtl
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItemDtl
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRInboundDeliveryItemDtl
		 */
		//	onExit: function() {
		//
		//	}

	});

});