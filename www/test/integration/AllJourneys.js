/* global QUnit*/

sap.ui.define([
	"sap/ui/test/Opa5",
	"com/briselcone/Briselcorn_WMS/test/integration/pages/Common",
	"sap/ui/test/opaQunit",
	"com/briselcone/Briselcorn_WMS/test/integration/pages/Menu",
	"com/briselcone/Briselcorn_WMS/test/integration/navigationJourney"
], function (Opa5, Common) {
	"use strict";
	Opa5.extendConfig({
		arrangements: new Common(),
		viewNamespace: "com.briselcone.Briselcorn_WMS.view.",
		autoWait: true
	});
});