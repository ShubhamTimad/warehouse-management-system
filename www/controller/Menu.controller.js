sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"com/timad/internalwms/utils/util"
], function (Controller, util) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.Menu", {
		onInit: function () {

			//create Datawedge Profile
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				// var oBusyDialog = new sap.m.BusyDialog({
				// 	text: "Creating DataWedge Profile Please wait...",
				// });
				// oBusyDialog.open();
				// util.createDataWedgeProfile.call(this, oBusyDialog, function (appId, datawedgeVersion) {
				// 	oBusyDialog.close();
				// 	// sap.sAppId = appId;
				// 	sap.sDatawedgeVersion = datawedgeVersion;
				// }.bind(this));
			}
		},
		onLogout: function () {
			var oModel = this.getOwnerComponent().getModel();
			// if (oModel) {
			// 	oModel.invalidate();
			// }
			// sap.ui.core.UIComponent.getRouterFor(this).navTo("Login", {});
			var that = this;
			sap.m.MessageBox.show("Do you want to Logout?", {
				icon: sap.m.MessageBox.Icon.QUESTION,
				title: "Confirm",
				actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
				onClose: function (oAction) {
					if (oAction == "OK") {
						that.getOwnerComponent().getRouter(that).navTo("Login");

					}
				}
			});

		},
		onItemPress: function (oEvent) {
			var oListobj = oEvent.getParameters().listItem.getBindingContext("menus").getObject();
			delete oListobj.icon;
			var oSelectedListItemObj = JSON.stringify(oListobj);
			if (oListobj.text == "Order Return") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("ordeRreturn");
				// sap.ui.core.UIComponent.getRouterFor(this).navTo("returnOrder");
			} else if (oListobj.text == "Physial Inventory") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("physical_Inv_Doc");
			} else if (oListobj.text == "Good Receipt") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("Good_Receipt");
			} else if (oListobj.text == "Bin to Bin transfer") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("BintoBin");
			} else if (oListobj.text == "Supplier Return") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("supplierReturn");
			} else if (oListobj.text == "PutAway") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("PutAway");
			} else if (oListobj.text == "Bin Transfer") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("binToBin_MAT");
			} else if (oListobj.text == "Print") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("Print");
			} else if (oListobj.text == "Reprint") {
				var oSelectedListItemObj = JSON.stringify(oListobj);
				sap.ui.core.UIComponent.getRouterFor(this).navTo("RePrint");
			} else if (oListobj.text == "Issue Against Order") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("issueAgainstOrder");
			} else if (oListobj.text == "Issue Against Reservation") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("issueAgainstRes");
			} else if (oListobj.text == "Return Against Reservation") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("returnAgainstRes");
			} else if (oListobj.text == "Return Against Order") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("returnAgainstOrder_List");
			}
			else if (oListobj.text == "Plant Transfer") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("plantToPlant");
			}
			else if (oListobj.text == "Empty Bins") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("EmptyBins");
			}
			else {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("GIView", {
					routeData: oSelectedListItemObj
				});
			}
		}
	});
});