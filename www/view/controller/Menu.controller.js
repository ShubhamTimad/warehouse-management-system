sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"com/crave/bristlecone/utils/util"
], function (Controller, util) {
	"use strict";

	return Controller.extend("com.crave.bristlecone.controller.Menu", {
		onInit: function () {
			var listModel = new sap.ui.model.json.JSONModel("./model/physicalInvData.json");
			this.getOwnerComponent().setModel(listModel, "listModel");
			
			//create Datawedge Profile
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				var oBusyDialog = new sap.m.BusyDialog({
					text: "Creating DataWedge Profile Please wait...",
				});
				oBusyDialog.open();
				util.createDataWedgeProfile.call(this, oBusyDialog, function (appId, datawedgeVersion) {
					oBusyDialog.close();
					sap.sAppId = appId;
					sap.sDatawedgeVersion = datawedgeVersion;
				}.bind(this));
			}
		},
		onLogout: function () {
			var oModel = this.getOwnerComponent().getModel();
			if (oModel) {
				oModel.invalidate();
			}
			sap.ui.core.UIComponent.getRouterFor(this).navTo("Login", {});
		},
		onItemPress: function (oEvent) {
			var oListobj = oEvent.getParameters().listItem.getBindingContext("menus").getObject();
			delete oListobj.icon;
			var oSelectedListItemObj = JSON.stringify(oListobj);
			if (oListobj.text == "Order Return") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("ordeRreturn");
				// sap.ui.core.UIComponent.getRouterFor(this).navTo("returnOrder");
			}
			else if(oListobj.text == "Physial Inventory"){
				sap.ui.core.UIComponent.getRouterFor(this).navTo("physical_Inv_Doc");
			}
			else {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("GIView", {
					routeData: oSelectedListItemObj
				});
			}
			}
	});
});