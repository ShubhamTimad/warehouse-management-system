sap.ui.define([
	"sap/ui/core/mvc/Controller"
], function (Controller) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GRReservationItemDetail", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRReservationItemDetail
		 */
		onInit: function () {
			sap.ui.getCore().RESListItmDtlFlag = true;
			sap.ui.getCore().Serial_manual = false;
			sap.ui.getCore().Serial_No = [];
			sap.ui.core.UIComponent.getRouterFor(this).attachRoutePatternMatched(this.onRouteMatched, this);
		},
		onNav: function () {
			this.getOwnerComponent().getRouter(this).navTo("GRReservationItem");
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
			if (sap.ui.getCore().RESListItmDtlFlag) {
				this.bindData();
				sap.ui.getCore().RESListItmDtlFlag = false;
			}
		},
		bindData: function () {
			var that = this;
			var view = that.getView();
			var ResItmDetData = sap.ui.getCore().selectedResItem;
			var unit = "EA";
			var ResrvQunt = com.crave.bristlecone.utils.Formatter.filterInt(ResItmDetData.ResrvQunt) + "  " + unit;
			var AvaQunt = com.crave.bristlecone.utils.Formatter.filterInt(ResItmDetData.AvaQunt) + "  " + unit;

			view.byId("RID_ItmNo").setText(ResItmDetData.ResMatPos);
			view.byId("RID_PLNT").setText(ResItmDetData.Plant);
			view.byId("RID_Loc").setText(ResItmDetData.StrLoc);
			view.byId("RID_Mat").setText(ResItmDetData.Material);
			view.byId("RID_Desc").setText(ResItmDetData.MatDesc);
			view.byId("RID_MT").setText(ResItmDetData.MovTyp);
			view.byId("RID_ResQty").setText(ResrvQunt);
			view.byId("RID_AvQty").setText(AvaQunt);
			view.byId("RID_QT").setValue(ResItmDetData.inp_qty);

		},
		onChangeQty: function (oEvent) {
			var that = this;
			var view = that.getView();
			var searchString = oEvent.mParameters.newValue;
			var searchId = oEvent.mParameters.id;
			var inpId = sap.ui.getCore().byId(searchId);

			if (parseInt(searchString) > parseInt(view.byId("RID_AvQty").getText())) {
				inpId.setValue("");
				that.showAlert("Quantity should be greater or equal to open quantity");
			}
		},
		showAlert: function (msg) {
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
			 * @memberOf com.crave.bristlecone.view.GRReservationItemDetail
			 */
			//	onBeforeRendering: function() {
			//
			//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRReservationItemDetail
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRReservationItemDetail
		 */
		//	onExit: function() {
		//
		//	}

	});

});