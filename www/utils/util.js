sap.ui.define([
	"sap/ui/model/json/JSONModel",
	"sap/m/MessageBox",
	"sap/m/InstanceManager",
	"sap/ui/core/routing/History",
	"com/timad/internalwms/utils/jquery.qrcode.min"

], function (JSONModel, MessageBox, InstanceManager, History,qrcode) {
	return {

		handleScanStatus: function (oControl, Status, oNextControl) {
			var oIcon = oControl.getParent().getItems()[0];
			if (Status === "Scan") {
				oIcon.setSrc("sap-icon://arrow-right");
				oIcon.setColor("#E78C07");
			} else if (Status === "Success") {
				oIcon.setSrc("sap-icon://sys-enter");
				oIcon.setColor("#2B7D2B");
				oControl.getParent().getItems()[oControl.getParent().getItems().length - 1].setEnabled(false);
				oControl.setEnabled(false);
				if (oNextControl !== null) {
					var nextIcon = oNextControl.getParent().getItems()[0];
					oNextControl.setEnabled(true);
					nextIcon.setSrc("sap-icon://arrow-right");
					nextIcon.setColor("#E78C07");
					oNextControl.getParent().getItems()[oNextControl.getParent().getItems().length - 1].setEnabled(false);
				}
			} else if (Status === "Error") {
				oIcon.setSrc("sap-icon://message-error");
				oIcon.setColor("#BB0000");
			} else if (Status === "Null") {
				oIcon.setSrc("sap-icon://dummy");
			}
		},

		initializeIconModel: function () {
			var oIconObj = {
				error: {
					icon: "sap-icon://sys-cancel",
					color: "#ff0000"
				},
				success: {
					icon: "sap-icon://sys-enter",
					color: "#ff6701"
				},
				focus: {
					icon: "sap-icon://arrow-right",
					color: "#ff6701"
				},
				none: {
					icon: "sap-icon://none",
					color: "#f5f3f300"
				}
			};

			this.setModel(new JSONModel({
				stateIcon: oIconObj
			}), "stateIcon");
		},

		onNextIconTab: function (that, oControl) {
			var oIconTabBar = oControl.getItems();
			var oCurrentFocusTab = oControl.getSelectedKey();
			var oNextTab = null;
			for (var cnt = 0; cnt < oIconTabBar.length; cnt++) {
				if (oIconTabBar[cnt].getKey() === oCurrentFocusTab) {
					if (cnt < oIconTabBar.length - 1) {
						oNextTab = oIconTabBar[cnt + 1];
					} else {
						oNextTab = oIconTabBar[cnt];
					}
					break;
				}
			}
			oNextTab.setEnabled(true);
			oControl.setSelectedKey(oNextTab.getKey());
		},

		readData: function (obj) {
			var oSetting = {
				success: obj.success,
				error: obj.error
			};
			// add filter if available
			if (obj.filters) {
				oSetting.filters = obj.filters;
			}
			this.getOwnerComponent().getModel().read(obj.url, oSetting);
		},
		batchReadData: function (obj) {
			// var oSetting = {
			// 	success: obj.success,
			// 	error: obj.error
			// };
			// var oModel = this.getOwnerComponent().getModel();
			// obj["url"].forEach(function (item) {
			// 	oModel.read(item, oSetting);
			// });
			// oModel.submitChanges(oSetting);
			
			var oSetting = {
				success: obj.success,
				error: obj.error
			};
			var oModel=this.getOwnerComponent().getModel();
			obj.filters.forEach(function(item){
				oSetting.filters = item;
				oModel.read(obj.url,oSetting);
			});
			oModel.submitChanges(oSetting);
		},

			InputLiveChange: function (oEvent) {
			var sInputValue = oEvent.getSource().getValue();
			if (sInputValue !== "") {
				oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1].setEnabled(true);
			} else {
				/*if()*/
				oEvent.getSource().getParent().getItems()[oEvent.getSource().getParent().getItems().length - 1].setEnabled(false);

			}
		},
	handleScrollPage: function (sThis, pageId, iconTabIndx) {
			var that = sThis;
			var icontab = that.getView().byId("sampleicontab");
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
				jQuery.sap.delayedCall(400, that, function () {
					var xpageId = that.getView().byId(pageId);
					xpageId.scrollToElement(icontab.getItems()[iconTabIndx].getDomRef(), 100);
				}.bind(that));
			}
		},
		setBorderColor: function (oControl, state) {
			var oColor = ["Error", "Success", "None"].indexOf(state) === 0 ? "#ffcccc" : ["Error", "Success", "None"].indexOf(state) ===
				1 ? "#ccffcc" : "";
			if(oControl.$().context){
				if (oControl.$().context.firstElementChild.style.backgroundColor !== oColor) {
					oControl.$().context.firstElementChild.style.backgroundColor = oColor;
				}
			}
		},

		postData: function (obj, method) {
			var oSetting;
			var oModel = this.getOwnerComponent().getModel();
			if (method === "PUT") {
				oModel.sDefaultUpdateMethod = "PUT";
				oModel.refresh();
			}

			//oModel.setHeaders();
			if (!obj.hasOwnProperty("payload")) {
				MessageBox.error("Payload not found for post.");
				return;
			}
			if (oModel.getDeferredGroups().indexOf("PostData") === -1) {
				var aDeferredGroup = oModel.getDeferredGroups();
				aDeferredGroup.push("PostData");
				oModel.setDeferredGroups(aDeferredGroup);
			}
			//obj.payload
			for (var okey in obj.payload) {
				obj.payload[okey].forEach(function (payloadData, index) {

					if (okey === "normal") {
						oSetting = {
							groupId: "PostData",
							success: obj.success,
							error: obj.error,
							/*headers: {
							    "Content-ID": "100"
							}*/
						};
					} else {
						oSetting = {
							groupId: "PostData",
							success: obj.success,
							error: obj.error,
						};
					}
					if (method === "POST") {
						oModel.create(obj.url[okey], payloadData, oSetting);
					} else {
						oModel.update(obj.url[okey][index], payloadData, oSetting);
					}
				});
			}

			oModel.submitChanges(oSetting);
		},

		showErrorDialog: function (type, message, errorObj, callback, actionArr, titleDesc) {
			var that = this;
			var oActionArr = actionArr ? actionArr : [sap.m.MessageBox.Action.CLOSE];
			sap.m.MessageBox[type ? type : "show"](message, {
				title: titleDesc,
				details: errorObj ? errorObj : undefined,
				actions: oActionArr,
				onClose: function (action) {
					if (jQuery.type(callback) === "function") {
						callback(that, action);
					}
				}.bind(that)
			});
		},
		createDataWedgeProfile: function (oBusyDialog, callBack) {
			try {
				var oDelayedCall = null,
				    profileCreationStatus = window.localStorage.getItem("profile_Status");
				    
				   if(profileCreationStatus !== null){
				   	oBusyDialog.close();
				   	return;
				   }
				var oCreateProfile = function () {
					if (this.appId) {
						window.plugins.intentShim.sendBroadcast({
								action: 'com.symbol.datawedge.api.ACTION',
								extras: {
									"com.symbol.datawedge.api.SET_CONFIG": {
										"PROFILE_NAME": "ZWMS",
										"CONFIG_MODE": "CREATE_IF_NOT_EXIST",
										"PROFILE_ENABLED": "true",
										"PLUGIN_CONFIG": [{
											"PLUGIN_NAME": "INTENT",
											"RESET_CONFIG": "false",
											"PARAM_LIST": {
												"intent_output_enabled": "true",
												"intent_action": this.appId,
												"intent_category": "",
												"intent_delivery": 2
											}
										}],
										"APP_LIST": [{
											"PACKAGE_NAME": this.appId,
											"ACTIVITY_LIST": ["*"]
										}]
									}
								}
							},
							function (osuccess) {
								if (callBack) {
									callBack(this.appId, this.oDataWedgeVersion);
								}
									window.localStorage.setItem("profile_Status","true");
							}.bind(this),
							function (err) {
								oBusyDialog.close();
								sap.m.MessageToast.error("Error: Failed to create Profile", {
									details: err
								});
							}
						);
					} else {
						oBusyDialog.close();
						sap.m.MessageToast.error("Error: App ID is not found");
					}
				}.bind(this);

				var oDataWedgeVersion = function (callBack) {

					window.plugins.intentShim.registerBroadcastReceiver({
							filterActions: [
								'com.symbol.datawedge.api.RESULT_ACTION',
								'com.zebrascan.ACTION'
							],
							filterCategories: [
								'com.android.intent.category.DEFAULT',
								'android.intent.category.DEFAULT'
							]
						},
						function (intent) {
							jQuery.sap.clearDelayedCall(oDelayedCall);
							if (intent.extras) {
								this.oDataWedgeVersionVal = intent.extras["com.symbol.datawedge.api.RESULT_GET_VERSION_INFO"].DATAWEDGE;
								if (this.oDataWedgeVersionVal >= "6.3") {
									if (callBack) {
										callBack(this.oDataWedgeVersionVal);
									}
								}

							}
						}
					);

					window.plugins.intentShim.sendBroadcast({
							action: 'com.symbol.datawedge.api.ACTION',
							extras: {
								'com.symbol.datawedge.api.GET_VERSION_INFO': "",
								'SEND_RESULT': 'true'
							}
						},
						function (d) {
							console.log(d);
							oDelayedCall = jQuery.sap.delayedCall(5000, null, function () {
								if (!this.oDataWedgeVersionVal) {
									oBusyDialog.close();
									MessageBox.warning("Auto Setup for DataWedge profile failed!", {
										details: "Datawedge version below 6.3 do not support auto profile creation."
									});
								}
								window.localStorage.setItem("profile_Status","false");
							}.bind(this), null);
						}.bind(this),
						function (e) {
							console.log('Failed to import DataWedge Configuration!', e);
						}
					);
				};

				if (sap.FioriClient) {
					this.appId = sap.Logon.applicationId;
					oDataWedgeVersion(function () {
						oCreateProfile();
					}.bind(this));
				} else {
					sap.Settings.getConfigProperty(function (s) {
						this.appId = s;
						oDataWedgeVersion(function () {
							oCreateProfile();
						}.bind(this));
					}.bind(this), function (err) {
						oBusyDialog.close();
						sap.m.MessageBox.error("failed to fetch App ID");
					}.bind(this), "ApplicationIdentifier");
				}
			} catch (e) {
				oBusyDialog.close();
				sap.m.MessageToast.show("Error: failed to create DataWedge profile.");
			}
		},

		showLoader: function () {
			this.myFunction = function (oEvent) {
				oEvent.getSource().destroy();
			}.bind(this);
			this.busyDialog = new sap.m.BusyDialog({
				text: "Please wait...",
			});
			this.busyDialog.attachClose(null, this.myFunction, this.busyDialog);
			return this.busyDialog;
		},
		navBack: function (_from) {
			var oHistory = History.getInstance();
			var sPreviousHash = oHistory.getPreviousHash();
			if (sPreviousHash !== undefined) {
				window.history.go(-1);
			} else {
				if (_from) {
					// switch (_from.getView().getViewName().split(".")[4]) {
					// case "Orders":
					// 	var hashChanger = new HashChanger();
					// 	hashChanger.replaceHash("");
					// 	break;
					// }
				}
			}
		},
		textToBase64Barcode: function (text) {
			var canvas = document.createElement("div", {
				id: "myId"
			});
			jQuery(canvas).qrcode({
				width: 100,
				height: 100,
				text: text
			}, {
				text: text
			});
			return canvas.children[0].toDataURL();
		},
		logout: function (that, sPagename) {
			MessageBox.show("Do you want to Logout?", {
				icon: MessageBox.Icon.QUESTION,
				title: "Confirm",
				actions: [MessageBox.Action.YES, MessageBox.Action.NO],
				initialFocus: MessageBox.Action.NO,
				onClose: function (oAction) {
					if (oAction === "YES") {
						//code to comment in future
						var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
						oRouter.navTo("RouteLogin");
						$.ajax({
							type: "GET",
							url: "/sap/public/bc/icf/logoff", //For APK add sap.sUrl is front of url //sap.sUrl+
						}).done(function (data) {
							if (!document.execCommand("ClearAuthenticationCache")) {
								//"ClearAuthenticationCache" will work only for IE. Below code for other browsers
								$.ajax({
									type: "GET",
									url: "/sap/opu/odata/SOME/SERVICE", //any URL to a Gateway service sap.sUrl+
									username: 'dummy',
									password: 'dummy',
									statusCode: {
										401: function () {}
									},
									error: function () {

									}
								});
								var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
								oRouter.navTo(sPagename);
							} else {
								var oRouter = sap.ui.core.UIComponent.getRouterFor(that);
								oRouter.navTo(sPagename);
								document.execCommand("ClearAuthenticationCache", "false");
							}
						});

					}
				}
			});
		},
		scanerFunction: function () {
		try {
			if (sap.ui.Device.system.phone || sap.ui.Device.system.tablet) {
			// var oBusyDialog = new sap.m.BusyDialog({
			// 	text: "Creating DataWedge Profile Please wait...",
			// });
				if (window.plugins.intentShim) {
				window.plugins.intentShim.registerBroadcastReceiver({
						filterActions: [
							sap.sAppId,
							"com.drl.wms.DRLWMS"
						]
					},
					function (intent) {
						var oResult = intent.extras["com.symbol.datawedge.data_string"];
						if (oResult) {
							if (sap.ui.getCore().oMyCurrentView) {
								var oEventBus = sap.ui.getCore().getEventBus();
								oEventBus.publish("LaserScanner", sap.ui.getCore().oMyCurrentView, {
									ScanValue: oResult
								});
							} else {
								if (!sap.ui.getCore().getconfigSettingSet.LaserScan) {
									sap.m.MessageToast.show("Laser Scan not enabled!");
								}
							}
						}
					}.bind(this));
			}
			}
		} catch (e) {
			console.log(e);
		}
	},
	formatDateS: function (date) {
			try {
				if (date) {
					var oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
						pattern: "yyyy-MM-ddTHH:mm:ss"
					});
					var d = new Date(date);
					d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
					return oDateFormat.format(d);
				}
			} catch (e) {
				console.log(e);

			}
		},
			handleViewSettingDlgConfirmBtn: function (iThis, oEve) {
			var that = iThis;
			var filFunc = function () {
				//filter item
				var list = that.getView().byId("sampleicontab").getItems()[0].getContent()[1];
				if (oEve.getParameter('filterCompoundKeys')) {
					var filterKey = Object.keys(oEve.getParameter('filterCompoundKeys'))[0];
					var params = oEve.getParameters();
					var oBinding = list.getBinding("items");
					var aFilter = [];
					for (var i in params.filterItems) {
						aFilter.push(new sap.ui.model.Filter(filterKey, sap.ui.model.FilterOperator.Contains, params.filterItems[i].getText()));
					}
					if (aFilter.length > 0) {
						oBinding.filter(new sap.ui.model.Filter({
							filters: aFilter
						}));
					} else {
						oBinding.filter([]);
					}
				}

				//sort
				if (oEve.getParameter('sortItem')) {
					var sortOrderVal = oEve.getParameter('sortDescending');
					var sortKey = oEve.getParameter('sortItem').getProperty('key');
					list.getBinding('items').sort(new sap.ui.model.Sorter(sortKey, sortOrderVal));
				}
			};
			if (that.searchDateObj["hasDate"]) {
				that.searchDateObj["hasDate"] = false;
				that.getList();
			} else {
				filFunc(oEve);
			}
		}
	};
});