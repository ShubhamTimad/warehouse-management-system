sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"com/timad/internalwms/utils/util"

], function (Controller, util) {
	"use strict";

	return Controller.extend("com.timad.internalwms.controller.QRCode", {

		onInit: function () {
			var that = this;
			this.getView().addEventDelegate({
				onBeforeShow: function () {
					if (sap.LSize === "S") {
						that.getView().byId("smallPanel").setProperty("visible", true);
						that.getView().byId("mediumPanel").setProperty("visible", false);
						that.getView().byId("largePanel").setProperty("visible", false);
					} else if (sap.LSize === "M") {
						that.getView().byId("smallPanel").setProperty("visible", false);
						that.getView().byId("mediumPanel").setProperty("visible", true);
						that.getView().byId("largePanel").setProperty("visible", false);
					} else {
						that.getView().byId("smallPanel").setProperty("visible", false);
						that.getView().byId("mediumPanel").setProperty("visible", false);
						that.getView().byId("largePanel").setProperty("visible", true);
					}
					that.getView().byId("printLabelM").setText(sap.printLabel);
					that.getView().byId("printLabelL").setText(sap.printLabel);
					var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
						pattern: "dd.MM.yyyy"
					});
					var tempDate1 = dtFormat.format(new Date());
					var hrs=Number(new Date().getHours())<10?"0"+new Date().getHours():new Date().getHours();
					var min=Number(new Date().getMinutes())<10?"0"+new Date().getMinutes():new Date().getMinutes();
					var tempDate = tempDate1+" "+hrs+":"+min;

					//setting detail model using SUSetModel data to show first QRCode
					that.currentPage = 0;
					var detailModelData = that.getOwnerComponent().getModel("detailModel").getData();
					var data = [];
					detailModelData.QR = [];
					// sap.ReprintSU
					if (sap.printLabel === "RPrint") {
						data.push(sap.ReprintSU);
					} else if (sap.printLabel === "Print") {
						data = that.getOwnerComponent().getModel('SUSetModel').getData().items;
					}
					var MainData = [];
					for (var i = 0; i <= data.length - 1; i++) {
						var obj = {
							QRCode: util.textToBase64Barcode(data[i].DestinationSU),
							DestinationSU: data[i].DestinationSU,
							printDate: tempDate,
							DestTargetQty: data[i].DestTargetQty,
							QtyUnit: data[i].QtyUnit
						};
						detailModelData.QR.push(obj);
					}
					// that.getOwnerComponent().getModel("detailModel").setData({
					// 	items: MainData
					// });
					that.getOwnerComponent().getModel("detailModel").refresh();
					// var obj = detailModelData[0];
					// obj.QRCode = util.textToBase64Barcode(data[0].DestinationSU);

					// that.getOwnerComponent().getModel("detailModel").setData({
					// 	items: detailModelData
					// });
					// 	// that.getOwnerComponent().getModel("detailModel").refresh();
					// } else {
					// 	return;
					// }

					var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
						pattern: "yyyy-MM-ddTHH:MM:SS"
					});
					var tempDate = dtFormat.format(new Date());
					var entrydate = tempDate.split("T")[0];
					var temptime = tempDate.split("T")[1];
					//	this.getView().byId("txt_date").setText(entrydate);
					//	this.getView().byId("txt_Time").setText(temptime);
				}.bind(this)
			});
			// this.getView().addEventDelegate({
			// 	onBeforeShow: function () {
			// 		//setting detail model using SUSetModel data to show first QRCode
			// 		var data = this.getOwnerComponent().getModel('SUSetModel').getData().items;
			// 	if (!data.length === 0) {
			// 			var obj = data[0];
			// 			obj.QRCode = util.textToBase64Barcode(obj.DestinationSU);
			// 			this.getOwnerComponent().getModel("detailModel").setData({
			// 				items: [obj]
			// 			});
			// 			this.getOwnerComponent().getModel("detailModel").refresh();
			// 		} else {
			// 			return;
			// 		}

			// 		var dtFormat = sap.ui.core.format.DateFormat.getDateInstance({
			// 			pattern: "yyyy-MM-ddTHH:MM:SS"
			// 		});
			// 		var tempDate = dtFormat.format(new Date());
			// 		var entrydate = tempDate.split("T")[0];
			// 		var temptime = tempDate.split("T")[1];
			// 		//	this.getView().byId("txt_date").setText(entrydate);
			// 		//	this.getView().byId("txt_Time").setText(temptime);
			// 	}.bind(this)
			// });
		},

		onBack: function () {
			var that = this;
			// that.getView().byId("smallPanel").setProperty("visible", false);
			// that.getView().byId("mediumPanel").setProperty("visible", false);
			// that.getView().byId("largePanel").setProperty("visible", false);
			sap.LSize = "fromPreview";
			history.back(-1);
		}

	});

});