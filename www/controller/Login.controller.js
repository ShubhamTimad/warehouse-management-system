sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/model/odata/v2/ODataModel"
], function (Controller, ODataModel) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.Login", {

		onInit: function () {

			// Android Log In Nav Back 
			this._oRouter = sap.ui.core.UIComponent.getRouterFor(this);
			this._oRouter.getRoute("Login").attachPatternMatched(this.onRouteMatchedSLBatch, this);
			this.getView().addEventDelegate({
				onBeforeShow: function () {
					var that = this;
					sap.ui.getCore().Clone = "true";
					that.onclearData();

				}.bind(this)
			});
			// 
		},
		onclearData: function () {
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				Reprint: []
			}), "oModelReprint");
			this.getOwnerComponent().getModel("oModelReprint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				Reprint: []
			}), "oModelputAwayData");
			this.getOwnerComponent().getModel("oModelputAwayData").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "listModelReprint");
			this.getOwnerComponent().getModel("listModelReprint").refresh();
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				items: []
			}), "listModelPutAway");
			this.getOwnerComponent().getModel("listModelPutAway").refresh();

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
			var oDialog = this.showLoader();
			var oModel = new sap.ui.model.json.JSONModel("./model/Print.json");
			this.getOwnerComponent().setModel(oModel, "oModelPrint");
			var oModel1 = new sap.ui.model.json.JSONModel("./model/PutAway.json");
			this.getOwnerComponent().setModel(oModel1, "oModelPutAway");
			var listModel = new sap.ui.model.json.JSONModel("./model/physicalInvData.json");
			this.getOwnerComponent().setModel(listModel, "phyModel");
			var IssueOrderModel = new sap.ui.model.json.JSONModel("./model/IssueOrder.json");
			this.getOwnerComponent().setModel(IssueOrderModel, "IssueOrderModel");
			sap.ui.getCore().TO =     "3000000000";
			sap.ui.getCore().MatDoc = "4900000000";
			this.getOwnerComponent().setModel(new sap.ui.model.json.JSONModel({
				data: []
			}), "ReturnOrderModel");
			var plantToPlant = new sap.ui.model.json.JSONModel("./model/plantToPlant.json");
			this.getOwnerComponent().setModel(plantToPlant, "plantToPlant");

			var SupplierModel = new sap.ui.model.json.JSONModel("./model/supplierReturn.json");
			this.getOwnerComponent().setModel(SupplierModel, "SupplierModel");
			var ReturnOrderModel= new sap.ui.model.json.JSONModel("./model/ReturnOrder.json");
			this.getOwnerComponent().setModel(ReturnOrderModel, "OrderReturnModel");
				var IssueAgainstReservation= new sap.ui.model.json.JSONModel("./model/IAR.json");
			this.getOwnerComponent().setModel(IssueAgainstReservation, "oModelIAR");
				var ReturnAgainstReservation= new sap.ui.model.json.JSONModel("./model/RAR.json");
			this.getOwnerComponent().setModel(ReturnAgainstReservation, "oModelRAR");
			
			var oUser = this.getView().byId("inpUsername").getValue().trim();
			var oPassword = this.getView().byId("inppassword").getValue().trim();

			if (oUser === "timad" && oPassword === "timad") {
				sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu", {});
			} else {
				sap.m.MessageBox.error("Wrong Username or Password", {
					title: "Error"
						// details: err.getParameters().responseText,
						// actions: [sap.m.MessageBox.Action.CLOSE],
						// onClose: function (action) {}
				});
			}

			// var sUrl = "http://10.101.5.69:8010/sap/opu/odata/sap/ZGW_WM_UCT_SRV/";
			//var sUrl = "http://alinNGD.uct.local:8010/sap/opu/odata/sap/ZGW_WM_UCT_SRV";
			//	var sUrl = "/Brestlecone/sap/opu/odata/sap/ZGW_WM_UCT_SRV";
			// oDialog.open();
			// var oModel = new ODataModel(sUrl, {
			// 	user:oUser,
			// 	password:oPassword,
			// 	json: true,
			// 	bWithCredentials: true,
			// 	maxDataServiceVersion: "2.0",
			// 	useBatch: true,
			// 	"defaultOperationMode": "Server",
			// 	"defaultBindingMode": "OneWay",
			// 		"defaultCountMode": "Request"
			// }).attachMetadataFailed(function (err) {
			// 	oDialog.close();
			// 	if (err.getParameters().response.statusCode === 401) {
			// 		sap.m.MessageBox.error("Invalid Credentials", {
			// 			title: "Error",
			// 			details: err.getParameters().responseText,
			// 			actions: [sap.m.MessageBox.Action.CLOSE],
			// 			onClose: function (action) {}
			// 		});
			// 	}
			// 	else{
			// 		sap.m.MessageBox.error(err.getParameters().response.statusCode, {
			// 			title: "Error",
			// 			details: err.getParameters().responseText,
			// 			actions: [sap.m.MessageBox.Action.CLOSE],
			// 			onClose: function (action) {}
			// 		});
			// 	}
			// }.bind(this)).attachMetadataLoaded(function (results) {
			// 	oDialog.close();
			// 	this.getOwnerComponent().setModel(oModel);
			// 	sap.ui.core.UIComponent.getRouterFor(this).navTo("RouteMenu", {});
			// }.bind(this));
		},

		// Android Log In Nav Back 
		onRouteMatchedSLBatch: function () {
			document.addEventListener("deviceready", jQuery.proxy(this.onDeviceReady, this), false);
		},
		onDeviceReady: function () {
			document.addEventListener("backbutton", this.onBackKeyDown, false);
		},
		onBackKeyDown: function () {
			var tile = location.hash.split("/")[1];
			if (tile === 'menu' || tile === undefined || tile === '') {
				return;
			}
			// else {
			// 	util.navBack();
			// }
			// MessageBox.show("Hi");
			// Handle here the BackButton
		},
		// Android Log In Nav Back 

	});

});