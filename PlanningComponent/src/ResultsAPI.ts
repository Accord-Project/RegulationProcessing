import {Operator,operatorToString} from "bcrlparser";

export async function callResultsAPI(url: string, complianceCheckName: string, entityIds: Array<String>, 
		operator: Operator, desiredValue: string, unit?:string, buildingCodeReference: string, 
		additionalData?: object,models: Array<String>,webhookURL?: string) : Array<IDResult> {

		let results : Array<IDResult> = [];

		const jsonData = generateJSONData(url, complianceCheckName, entityIds,operator, desiredValue, unit, buildingCodeReference, additionalData,models,webhookURL);

		console.log(jsonData);

		return [] as Array<IDResult>;

  		const response = await getResponse(url,complianceCheckName,jsonData);

  		for (const result of response.results) {
  			results.push({ entityId: result.entityId, result: result.answer, resultSet: []})
  		}
}

function generateJSONData(url: string, complianceCheckName: string, entityIds: Array<String>, 
		operator: Operator, desiredValue: string, unit?:string, buildingCodeReference: string, 
		additionalData?: object,models: Array<String>,webhookURL?: string) : string {

		const resultsModel = { entityIds:entityIds,comparator:operatorToString(operator),desiredValue:desiredValue,buildingCodeReference:buildingCodeReference};
		if (unit != undefined) resultsModel.unit=resultsModel.unit;
		console.log(url+"/"+complianceCheckName);
		console.table(resultsModel)
		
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

  		console.log("Initialise Check:"+url+"/"+complianceCheckName);
  		console.log(await response.text());
  		const body = await response.json();
  		
  		while (true) {
  			await new Promise(r => setTimeout(r, 1000));
  			const response2 = await fetch(url+"/"+body.CheckJobID+"/status");
  			const body2 = await response2.json();
  			if (body2.complete) break;
  		}
  		console.log("Check Ready:"+url+"/"+complianceCheckName);


  		const response2 = await fetch(url+"/"+body.CheckJobID+"/result");
  		const body2 = await response2.json();
  		
}


export async function getValueResultsAPI(url: string, complianceCheckName: string, entityIds: Array<String>, 
		operator: Operator, desiredValue: string, unit?:string, buildingCodeReference: string, 
		additionalData?: object,models: Array<String>,webhookURL?: string) : Array<IDResult> {

		const jsonData = generateJSONData(url, complianceCheckName, entityIds,operator, desiredValue, unit, buildingCodeReference, additionalData,models,webhookURL);
		console.log(jsonData);
		const response = await getResponse(url,complianceCheckName,jsonData);
		console.log(response);
		
}