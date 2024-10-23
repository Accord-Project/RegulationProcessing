import {Operator,operatorToString} from "bcrlparser";

export async function callResultsAPI(url: string, complianceCheckName: string, entityIds: Array<String>, 
		operator: Operator, desiredValue: string, unit?:string, buildingCodeReference: string, 
		additionalData?: object,models: Array<String>,webhookURL?: string) : Array<IDResult> {



		const resultsModel = { entityIds:entityIds,comparator:operatorToString(operator),desiredValue:desiredValue,buildingCodeReference:buildingCodeReference};
		if (unit != undefined) resultsModel.unit=resultsModel.unit;
		console.log(url+"/"+complianceCheckName);
		console.table(resultsModel)
		return [] as Array<IDResult>;

		resultsModel.models = models;
		if (additionalData != undefined) resultsModel.additionalData=additionalData;
		if (webhookURL != undefined) resultsModel.webhookURL=webhookURL;

		
		const jsonData = JSON.stringify(resultsModel);



		const response = await fetch(url+"/"+complianceCheckName, {
  			method: "PUT",
  			body: jsonData,
  			headers: { "Content-Type": "application/json" }
  		});

  		console.log("Initialise Check:"+url+"/"+complianceCheckName);
  		const body = await response.json();
  		
  		while (true) {
  			await new Promise(r => setTimeout(r, 1000));
  			const response2 = await fetch(url+"/"+body.CheckJobID);
  			const body2 = await response2.json();
  			if (body2.complete) break;
  		}
  		console.log("Check Ready:"+url+"/"+complianceCheckName);


  		const response2 = await fetch(url+"/result"+body.CheckJobID);
  		const body2 = await response2.json();
  		let results : Array<IDResult> = [];
  		for (const result of response2.results) {
  			results.push({ entityId: result.entityId, result: result.answer, resultSet: []})
  		}
}