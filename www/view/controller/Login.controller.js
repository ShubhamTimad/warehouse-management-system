sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/odata/v2/ODataModel"
], function (Controller, ODataModel) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.Login", {

		/**
		 * Called when a controller is instantiated and its View controls (if available) are already created.
		 * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
		 * @memberOf com.crave.bristlecone.view.Login
		 */
		onInit: function () {

		},
		showLoader: function () {
			this.myFunction = function (oEvent) {
				oEvent.getSource().destroy();
			}.bind(this);
			this.busyDialog = new sap.m.BusyDialog({
				text: "Please wait, Verifying...",
			});
			this.busyDialog.attachClose(null, this.myFunction, this.busyDialog);
			return this.busyDialog;
		},
		onDetach: function () {
			this.getOwnerComponent().getModel().invalidate();
		},
		onLogin: function () {
			var oDialog =  this.showLoader();
			 //"MANISH.MESHR"
			 //"Crave@123"
			  var oUser = this.getView().byId("inpUsername").getValue().trim(),
			      oPassword= this.getView().byId("inppassword").getValue().trim();
					var sUrl = "http://10.101.5.69:8010/sap/opu/odata/sap/ZGW_WM_UCT_SRV/";
					//var sUrl = "http://alinNGD.uct.local:8010/sap/opu/odata/sap/ZGW_WM_UCT_SRV";
			//	var sUrl = "/Brestlecone/sap/opu/odata/sap/ZGW_WM_UCT_SRV";
				oDialog.open();
				var oModel = new ODataModel(sUrl, {
					user:oUser,
					password:oPassword,
					json: true,
					bWithCredentials: true,
					maxDataServiceVersion: "2.0",
					useBatch: true,
					"defaultOperationMode": "Server",
					"defaultBindingMode": "OneWay",
		 			"defaultCountMode": "Request"
				}).attachMetadataFailed(function (err) {
					oDialog.close();
					if (err.getParameters().response.statusCode === 401) {
						sap.m.MessageBox.error("Invalid Credentials", {
							title: "Error",
							details: err.getParameters().responseText,
							actions: [sap.m.MessageBox.Action.CLOSE],
							onClose: function (action) {}
						});
					}
					else{
						sap.m.MessageBox.error(err.getParameters().response.statusCode, {
							title: "Error",
							details: err.getParameters().responseText,
							actions: [sap.m.MessageBox.Action.CLOSE],
							onClose: function (action) {}
						});
					}
				}.bind(this)).attachMetadataLoaded(function (results) {
					oDialog.close();
					this.getOwnerComponent().setModel(oModel);
					sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu", {});
				}.bind(this));
			}
			/**
			 * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
			 * (NOT before the first rendering! onInit() is used for that one!).
			 * @memberOf com.crave.bristlecone.view.Login
			 */
			//	onBeforeRendering: function() {
			//
			//	},

		/**
		 * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
		 * This hook is the same one that SAPUI5 controls get after being rendered.
		 * @memberOf com.crave.bristlecone.view.Login
		 */
		//	onAfterRendering: function() {
		//
		//	},

		/**
		 * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
		 * @memberOf com.crave.bristlecone.view.Login
		 */
		//	onExit: function() {
		//
		//	}

	});

});