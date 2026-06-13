sap.ui.define([
	"sap/ui/core/mvc/Controller"
], function (Controller) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.GRPoSingleItemDetail", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.GRPoSingleItemDetail
		 */
		onInit: function () {
			this.getOwnerComponent().getRouter().getRoute("GRPoSingleItemDetail").attachPatternMatched(this.onRouteMatched, this);
			var Details = new sap.ui.model.json.JSONModel({
				Details: sap.ui.getCore().Details
			});
			this.getOwnerComponent().setModel(Details, "POsingleItem");
		},
		onNav: function () {
			this.getOwnerComponent().getRouter(this).navTo("GRPOItemDetails");
		},
		onRouteMatched: function () {
			this.byId("idStockType").setSelectedKey(null);
			this.byId("idSpecialStock").setSelectedKey(null);
			this.byId("idBatch").setValue(null);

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
		/**
		 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
		 * (NOT before the first rendering! onInit() is used for that one!).
		 * @memberOf com.crave.bristlecone.view.GRPoSingleItemDetail
		 */
		//	onBeforeRendering: function() {
		//
		//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.GRPoSingleItemDetail
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.GRPoSingleItemDetail
		 */
		//	onExit: function() {
		//
		//	}

	});

});