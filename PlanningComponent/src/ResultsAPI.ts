import {Operator,operatorToString} from "bcrlparser";
import {IDResult,ResponseResult} from "./ResultSet"

export async function callResultsAPI(url: string, complianceCheckName: string, entityIds: Array<String>, 
		operator: Operator, desiredValue: string, unit?:string, buildingCodeReference: string, 
		additionalData?: object,models: Array<String>,webhookURL?: string) : Array<IDResult> {

		let results : Array<IDResult> = [];

		const jsonData = generateJSONData(url, complianceCheckName, entityIds,operator, desiredValue, unit, buildingCodeReference, additionalData,models,webhookURL);
		
  		const response = await getResponse(url,complianceCheckName,jsonData);
  		for (const result of response.results) {
  			results.push({ id: result.entityId, result: answertoEnum(result.answer), resultSet: [{}]})
  		}
  		return results;
}

function answertoEnum(answer:boolean) {
	if (answer) return ResponseResult.TRUE 
	return ResponseResult.FALSE
}

function printRequest(url,complianceCheckName,resultsModel) {
	console.log("--------------------------------------");
	console.log("| "+url+"/"+complianceCheckName+resultsModel.comparator+resultsModel.desiredValue+resultsModel.unit+" |");
	console.log("| "+"Entities:"+JSON.stringify(resultsModel.entityIds)+" |");
	console.log("| "+"Building Code Reference:"+resultsModel.buildingCodeReference+" |");
	console.log("--------------------------------------");
}

function generateJSONData(url: string, complianceCheckName: string, entityIds: Array<String>, 
		operator: Operator, desiredValue: string, unit?:string, buildingCodeReference: string, 
		additionalData?: object,models: Array<String>,webhookURL?: string) : string {

		const resultsModel = { entityIds:entityIds,comparator:operatorToString(operator),desiredValue:desiredValue,buildingCodeReference:buildingCodeReference};
		if (unit != undefined) resultsModel.unit=resultsModel.unit;
		else resultsModel.unit="";

		printRequest(url,complianceCheckName,resultsModel);
		
		resultsModel.models = [];
		for (models of models) {
			resultsModel.models.push(models)
		}

		if (additionalData != undefined) resultsModel.additionalData=additionalData;
		if (webhookURL != undefined) resultsModel.webhookURL=webhookURL;

		
		return JSON.stringify(resultsModel);

}

async function getResponse(url:string, complianceCheckName:string, jsonData:string) {

		const response = await fetch(url+"/"+complianceCheckName, {
  			method: "PUT",
  			body: jsonData,
  			headers: { "Content-Type": "application/json" }
  		});
  		const body = await response.json();
  		
  		while (true) {
  			await new Promise(r => setTimeout(r, 1000));
  			const response2 = await fetch(url+"/"+body.CheckJobID+"/status");
  			const body2 = await response2.json();
  			if (body2.complete) break;
  		}
  		const response2 = await fetch(url+"/"+body.CheckJobID+"/result");
  		const body2 = await response2.json();
  		return body2;
}
