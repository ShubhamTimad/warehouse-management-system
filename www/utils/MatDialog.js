sap.ui.define([], function () {
	return {
		fnOpenMatDialog: function (callBackFnc,filters) {
			sap._oCusFilter = filters;
			var oSelectDialog = new sap.m.Dialog({
				title: "Select Material",
				subHeader:new sap.m.Bar({
					contentMiddle:new sap.m.SearchField({
						search: this.handleSearch
					})
				}),
				content: new sap.m.List({
					growing:true,
					growingThreshold:20,
					items: {
						path: "ListOfMaterialSet1>/ListOfMaterialSet1",
						filters: filters === undefined ? null : filters,
						filterType:"Control",
						template: new sap.m.StandardListItem({
							title: "{ListOfMaterialSet1>Material}",
							description: "{ListOfMaterialSet1>MatDecs}",
							type: "Active",
							press:callBackFnc
						})
					}
				}),
				beginButton: new sap.m.Button({
					text: "Close",
					press: function(oEvent){
						oEvent.getSource().getParent().close();	
						oEvent.getSource().getParent().destroy();
					}
				})
			})
			return oSelectDialog;
		},
		handleSearch: function (oEvent) {
		   var oList = oEvent.getSource().getParent().getParent().getContent()[0];
		   var oQuery = oEvent.getParameter("query");
		   var oFilter = [new sap.ui.model.Filter("Material","Contains",oQuery),
						  new sap.ui.model.Filter("MatDecs","Contains",oQuery)];
		   
		   if(sap._oCusFilter){
			sap._oCusFilter.forEach(function(oFilterCnst){
				oFilter.push(oFilterCnst);
			});
		   }
			var oFilters = new sap.ui.model.Filter(oFilter,sap._oCusFilter ? true : false);
			oList.getBinding("items").filter(oFilters);
		}

	};
});