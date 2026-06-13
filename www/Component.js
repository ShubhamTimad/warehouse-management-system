sap.ui.define([
	"sap/ui/core/UIComponent",
	"sap/ui/Device",
	"com/timad/internalwms/model/models",
	"com/timad/internalwms/utils/customIcon",
	"com/timad/internalwms/utils/util"
], function (UIComponent, Device, models,customIcon,util) {
	"use strict";

	return UIComponent.extend("com.timad.internalwms.Component", {

		metadata: {
			manifest: "json"
		},

		/**
		 * The component is initialized by UI5 automatically during the startup of the app and calls the init method once.
		 * @public
		 * @override
		 */
		init: function () {
			//initialize custome Icons ----- suryabhan 2/12/2020
			customIcon.initializeIcon();       
			// call the base component's init function
			UIComponent.prototype.init.apply(this, arguments);
			
			//initialize state Icon ie. error success current focus
			util.initializeIconModel.call(this); 
			
			// enable routing
			this.getRouter().initialize();
			// set the device model
			this.setModel(models.createDeviceModel(), "device");
		}
		// ,
		// 	"ZGW_WM_UCT_SRV": {
		// 		"uri": "/Brestlecone/sap/opu/odata/sap/ZGW_WM_UCT_SRV/",
		// 		"type": "OData",
		// 		"settings": {
		// 			"localUri": "localService/metadata.xml"
		// 		}
		// 	}
		
		// ,
		// 	"": {
		// 		"type": "sap.ui.model.odata.v2.ODataModel",
		// 		"settings": {
		// 			"defaultOperationMode": "Server",
		// 			"defaultBindingMode": "OneWay",
		// 			"defaultCountMode": "Request"
		// 		},
		// 		"dataSource": "ZGW_WM_UCT_SRV",
		// 		"preload": true
		// 	}
	});
});