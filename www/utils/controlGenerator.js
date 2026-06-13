sap.ui.define([
	"sap/m/IconTabBar",
	"sap/m/IconTabFilter",
	"sap/m/Button",
	"sap/m/CheckBox",
	"sap/ui/layout/Grid",
	"sap/ui/layout/form/Form",
	"sap/ui/layout/form/ResponsiveGridLayout",
	"sap/ui/layout/form/FormContainer",
	"sap/ui/layout/form/FormElement",
	"sap/m/Panel",
	"sap/m/HBox",
	"sap/m/Label"
], function (IconTabBar, IconTabFilter, Button, CheckBox, Grid, Form, ResponsiveGridLayout, FormContainer, FormElement, Panel, HBox,
	Label) {

	return {
		getControl: function (oControl, type, ctx) {
			var oCntrol = null;
			switch (type) {
			case "D":
				var oTmpCntrol = oControl.sort(function (cnt1, cnt2) {
					return Number(cnt1.ItmId.split("STEP")[1]) - Number(cnt2.ItmId.split("STEP")[1]);
				});
				if (!oCntrol) {
					oCntrol = new IconTabBar().addStyleClass("sapUiShowTbHrzBorder sapUiCustomBackroundColor sapUiAddPaddingCstBrd");
				}
				oTmpCntrol.forEach(function (oTab, index) {
					oCntrol.addItem(new IconTabFilter({
						icon:"sap-icon://customIcon/" + (index + 1).toString(),
						enabled: oTab.Active,
						tooltip: oTab.FieldLabel,
						text: oTab.FieldLabel,
						id: this.createId(oTab.ItmId)
					}));
				}.bind(this));
				break;
			case "BTN":
				oCntrol = [];
				oControl.forEach(function (btnObj, index) {
					if (!this.getView().byId(this.createId(btnObj.ItmId))) {
						var oTemBtn = new Button({
							icon: "sap-icon://" + btnObj.Icon,
							press: this[btnObj.Nav] ? this[btnObj.Nav] : function () {
								console.log("Not found", btnObj.Nav);
							},
							id: this.createId(btnObj.ItmId),
							enabled: btnObj.Active,
							text: btnObj.FieldLabel,
							type: "Emphasized"
						});
						if (index === 1) {
							oCntrol.push(new sap.m.ToolbarSpacer());
						}
						oCntrol.push(oTemBtn);
					}
				}.bind(this));

				break;
			case "QR" || "CB":
				oCntrol = ctx.getForm.call(ctx, oControl, this);
				break;
			case "TB":
				var oSortUiPost = oControl.sort(function (cnt1, cnt2) {
					return Number(cnt1.UiPosition) - Number(cnt2.UiPosition);
				});
				if (oSortUiPost[0].ItemType === "DET") {
					var oPanel = new Panel({
							headerText: oSortUiPost[0].FieldLabel,
							expandable: true,
							expanded:true,
							expand:this.onPanelExpan
						}),
						oGrid = new Grid({
							containerQuery:true,
							defaultSpan :"XL3 L3 M6 S12"
						});

					for (var cnt = 1; cnt <= oSortUiPost.length - 1; cnt++) {
						oGrid.addContent(new HBox({
							items: [new Label({
								text: oSortUiPost[cnt].FieldLabel
							}), new Label({
								text: "Test Data",
								design:"Bold"
							})]
						}));
					}
					oPanel.addContent(oGrid);
					oCntrol = oPanel.addStyleClass("setIconOfPanelRight_Down setIconOfPanelRight");
				} else {
					oCntrol = ctx.getForm.call(ctx, oControl, this);
				}
				break;
			}

			return oCntrol;
		},
		addControl: function (oControl, type) {
			switch (type.InputType) {
			case "D":
				this.getView().byId("dynCntCantainer").addContent(oControl);
				break;
			case "BTN":
				oControl.forEach(function (btn) {
					this.getView().byId("footerBar").addContent(btn);
				}.bind(this));

				break;
			case "QR" || "CB":
				this.getView().byId(type.SubItmId).addContent(oControl);
				break;
			case "TB":
				this.getView().byId(type.SubItmId).addContent(oControl);
				break;
			}
		},
		getForm: function (oFormData, ctx) {
			var desktopForm = new Form({
				editable: true,
				layout: new ResponsiveGridLayout({
					labelSpanXL: 3,
					labelSpanL: 3,
					labelSpanM: 3,
					labelSpanS: 12,
					adjustLabelSpan: false,
					emptySpanXL: 0,
					emptySpanL: 0,
					emptySpanM: 0,
					emptySpanS: 0,
					columnsXL: 1,
					columnsL: 1,
					columnsM: 1,
					singleContainerFullSize: false
				}),
				formContainers: this.getFormContainer(oFormData, ctx)
			}).addStyleClass("sapUiCustomRemoveFormPadding");
			return desktopForm;
		},
		getFormContainer: function (oFormEleData, ctx) {
			var oElements = [];
			oFormEleData.forEach(function (obj) {
				oElements.push(this.getFormElements(obj, ctx));
			}.bind(this));
			var formContainers = new FormContainer({
				formElements: oElements
			});
			return formContainers;
		},
		getFormElements: function (oEle, ctx) {
			var oElements = [];
			var cCntrl = this.setCntrl(oEle, ctx);

			var form_Element = new FormElement({
				// label: oEle.Fieldname,
				label: oEle.FieldLabel,
				fields: [
					new sap.m.HBox({
						items: cCntrl,
						layoutData: new sap.ui.layout.GridData({
							span: "XL6 L6 M6 S12"
						})
					})
				]
			});
			return form_Element;
		},
		setCntrl: function (oCntrl, ctx) {
			var output = "";
			switch (oCntrl.InputType) {
			case "QR":
				output = [new sap.m.Input({
					layoutData: new sap.m.FlexItemData({
						growFactor: 1,
						alignSelf: "Start"
					}),
					editable: oCntrl.Active,
				}), new Button({
					icon: "sap-icon://bar-code",
					press: ctx.barcodeScanner
				})];
				break;

			case "CB":
				output = new sap.m.CheckBox({
					tooltip: oCntrl.Fielddesc,
					layoutData: new sap.m.FlexItemData({
						growFactor: 1,
						alignSelf: "Start"
					}),
					editable: oCntrl.Active,
				});
				break;

			case "TB":
				output = new Label({
					text: oCntrl.DefaultValue,
					layoutData: new sap.m.FlexItemData({
						growFactor: 1,
						alignSelf: "Start"
					}),
				});
				break;
			case "EB":
				output = new sap.m.Input({
					layoutData: new sap.m.FlexItemData({
						growFactor: 1,
						alignSelf: "Start"
					}),
					editable: oCntrl.Active,
				});
				break;
			}
			return output;
		},

	};

});
//sapUiTinyMarginBeginEnd  sapUiTinyMarginBegin  sapUiTinyMarginEnd