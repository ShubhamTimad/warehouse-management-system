sap.ui.define([
	"sap/ui/core/IconPool"
], function (IconPool) {
	return {
		initializeIcon: function () {
			//add custom Icon in @customIcon collectionName ---- suryabhan 2/12/2020
			IconPool.addIcon("PI-User-Selection", "customIcon", "icomoon", "e900");
			IconPool.addIcon("PI-System-Guided", "customIcon", "icomoon", "e901");
			IconPool.addIcon("LM00", "customIcon", "icomoon", "e902");
			IconPool.addIcon("Kitting-Labels", "customIcon", "icomoon", "e903");
			IconPool.addIcon("1", "customIcon", "icomoon", "e904");
			IconPool.addIcon("2", "customIcon", "icomoon", "e905");
			IconPool.addIcon("3", "customIcon", "icomoon", "e906");
			IconPool.addIcon("4", "customIcon", "icomoon", "e907");
			IconPool.addIcon("5", "customIcon", "icomoon", "e908");
			IconPool.addIcon("6", "customIcon", "icomoon", "e909");
			IconPool.addIcon("7", "customIcon", "icomoon", "e90a");
			IconPool.addIcon("8", "customIcon", "icomoon", "e90b");
			IconPool.addIcon("9", "customIcon", "icomoon", "e90c");
		//	IconPool.addIcon("1", "customIcon", "icomoon", "e90d");
		}
	};
});