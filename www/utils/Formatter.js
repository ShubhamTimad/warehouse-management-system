jQuery.sap.declare("com.timad.internalwms.utils.Formatter");

com.timad.internalwms.utils.Formatter = {
	/**
	 * Upper the first character of giving string
	 * param{String} sStr input string
	 * @returns {String}} the input string with the first uppercase character
	 */
	uppercaseFirstChar: function(sStr) {
		return sStr.charAt(0).toUpperCase() + sStr.slice(1);
	},
	setVisible: function(value) {
		if (value === true) {
			return true;
		} else {
			return false;
		}
	},
	status: function(value) {
		if (value === true) {
			return true;
		} else {
			return false;
		}
	},
		// '/Date(1520899200000)/'
	stringDateFormatter:function(date){
		var dNewDate = date;
		if(date){
			if(jQuery.type(date) !== "date"){
				dNewDate= new Date(Number(date.split("(")[1].split(")")[0]));
			}
		var oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "MM/dd/yyyy"
			});
		return oDateFormat.format(dNewDate);
		}
		return null;
	},
	stringDateFormatterDot:function(date){
		var dNewDate = date;
		if(date){
			if(jQuery.type(date) !== "date"){
				dNewDate= new Date(Number(date.split("(")[1].split(")")[0]));
			}
		var oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "MM.dd.yyyy"
			});
		return oDateFormat.format(dNewDate);
		}
		return null;
	},
	setVisibleBtch: function(value) {
		if (value === "B") {
			return true;
		} else {
			return false;
		}
	},
	setVisibleSerial: function(value) {
		if (value === "S") {
			return true;
		} else {
			return false;
		}
	},
	batchValue: function(value, valBatch) {
		var inpId = this.getId();
		if (value === true) {
			if (valBatch) {
				sap.ui.getCore().byId(inpId).setEditable(false);
				return valBatch;
			} else {
				return valBatch;
			}
		}
	},
	batchVisible: function(value) {
		if (value === "") {
			return false;
		} else {
			return true;
		}
	},
	DateFormatter: function(date) {
		try {
				var date =parseInt(date.slice(6,19));
			date=new Date(date);
			var oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "MM/dd/yyyy"
			});
			//Returns a DateFormat instance for date and time
			var newDate = new Date(date.getTime() + date.getTimezoneOffset() * 60 * 1000);
			var offset = date.getTimezoneOffset() / 60;
			var hours = date.getHours();
			newDate.setHours(hours - offset);
			return oDateFormat.format(newDate);
		} catch (e) {
			return "";
		}
	},
	// 	DateFormatter: function(date) {
	// 	try {
	// 		var oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
	// 			pattern: "MM/dd/yyyy"
	// 		}); //Returns a DateFormat instance for date and time

	// 		if (date != null) {
	// 			return oDateFormat.format(date);
	// 		} else {
	// 			return "";
	// 		}
	// 	} catch (e) {
	// 		return "";
	// 	}
	// },
	noDecimals: function(value) {
		return value.substring(0, value.indexOf('.'));
	},
	filterInt: function(value) {
		return parseInt(value);
	},
	toDateFormatLab: function(date) {
		try {
			var oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
				pattern: "MM/dd/yyyy"
			}); //Returns a DateFormat instance for date and time

			if (date != null) {
				return oDateFormat.format(date);
			} else {
				return "";
			}
		} catch (e) {
			return "";
		}
	},
	getTime:function(time){
		   if(time){
			return sap.ui.model.odata.ODataUtils.formatValue(new Date(time.ms), "Edm.DateTime").split("T")[1].replace("'", "");
		   }
	}

};