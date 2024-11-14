import {PlanningInitialiser} from "./PlanningInitialiser"
import {parseBCRL, BCRLType, RASEType, BCRLExpression, raseTypeToString, BCRLItem, RASEType, operatorToString,Operator} from "bcrlparser"
import {bsddLookup} from "./BSDDLookup"
import {ResultSet, IDResult,ResponseResult} from "./ResultSet"
import {callResultsAPI,getValueResultsAPI} from "./ResultsAPI"

console.log("Starting Planning Component");

if (Bun.argv.length == 2) {
	console.log("Please supply initialisation file as parameter");
	process.exit();
}

console.log("Loading:"+Bun.argv[2]);
const initialiser = (await Bun.file(Bun.argv[2]).json()) as PlanningInitialiser;

for (const regulation of initialiser.regulations) {
	console.log("Processing Regulation:"+regulation);
	const parsedBCRL = await parseBCRL(regulation);
	if (initialiser.entityIds === undefined) initialiser.entityId=[];
	const results = await executeRASEList(parsedBCRL,initialiser.entityIds,1,initialiser.additionalData,initialiser.models,regulation);
}



async function executeRASEList(raseItems:Array<BCRLItem>, idSet: Array<string>,indent:number,additionalData: object, models: Array<string>,regulation:string) : Array<IDResult> {
	const applications = raseItems.filter((x) => x.raseType==RASEType.APPLICATION);
	let results : Array<IDResult> =  await executeRASE(applications,idSet,indent,RASEType.APPLICATION,additionalData,models,regulation);
	const selections = raseItems.filter((x) => x.raseType==RASEType.SELECTION);
	results = mergeIDset (results,  await executeRASE(selections,listFromSet(results),indent,RASEType.SELECTION,additionalData,models,regulation) );
	const exceptions = raseItems.filter((x) => x.raseType==RASEType.EXCEPTION);
	results = mergeIDset (results,  await executeRASE(exceptions,listFromSet(results),indent,RASEType.EXCEPTION,additionalData,models,regulation) );
	const requirements = raseItems.filter((x) => x.raseType==RASEType.REQUIREMENT);
	results = mergeIDset (results,  await executeRASE(requirements,listFromSet(results),indent,RASEType.REQUIREMENT,additionalData,models,regulation) );
	return results;
}

async function executeRASE(raseItems:Array<BCRLItem>, idSet: Array<string>,indent:number, mode:RASEType,additionalData: object, models: Array<string>,regulation:string) : Array<IDResult> {
	const indentedString = indentString(indent);
	let results : Array<IDResult> = [];
	for (const id of idSet) results.push({ id:id,result:ResponseResult.UNKNOWN,resultSet:[]})
	for (const raseItem of raseItems ) {
		console.log(indentedString + ":" + raseTypeToString(raseItem.raseType)+":"+raseItem.id);
		let innerResults : Array<IDResult> = [];
		if (raseItem.type == BCRLType.BOX) innerResults = await executeRASEList(raseItem.subItems,listFromSet(results),indent+1,additionalData,models,regulation)
		else innerResults = await executeBCRL(raseItem.expression,listFromSet(results),indent+1,raseItem.id,additionalData,models,regulation)
		if (mode == RASEType.APPLICATION || mode == RASEType.SELECTION) {
			//if one of these and it passes - then set to unknown 
			for (const innerResult of innerResults) {
				if (innerResult.result == ResponseResult.FALSE) innerResult.result = ResponseResult.TRUE;
				else if (innerResult.result == ResponseResult.PASS) innerResult.result = ResponseResult.UNKNOWN;
			}
		}
	}
	return results;
}

async function executeBCRL(bcrl: BCRLExpression, idSet: Array<string>, indent: number, identifier: string,additionalData: object, models: Array<string>,regulation:string) :  Array<IDResult> {
	let results : Array<IDResult> = [];
	const indentedString = indentString(indent);
	if (bcrl.operator == Operator.NOTEXISTS || bcrl.operator == Operator.EXISTS || bcrl.operator == Operator.FORALL) {
		if (bcrl.target == undefined) console.log("[Error] Unsupported FLOP");
		if (bcrl.value == undefined) console.log("[Error] Unsupported FLOP");
		
		let filter = undefined;
		let actual = undefined;
		if (Array.isArray(bcrl.value) && bcrl.value.length > 1) {
			filter = bcrl.value[1];
			actual = bcrl.value[0]
		} else if (Array.isArray(bcrl.value)) {
			actual = bcrl.value[0];
		}  else {
			actual = bcrl.value;
		}
		const targetResult =await callResultsAPI(bsddLookup(regulation,bcrl.target.replace("terms:","")),bcrl.target.replace("terms:",""),idSet,'','','',identifier,additionalData, models);
		if (filter != undefined) {
			const filterResult = await executeBCRL(filter,listFromSet(idSet),indent+1,identifier,additionalData,models,regulation);
		}
		const actualResult = await executeBCRL(actual,listFromSet(idSet),indent+1,identifier,additionalData,models,regulation);
		
	} else if (bcrl.operator == Operator.AND || bcrl.operator == Operator.OR) {
		let results1 = await executeBCRL(bcrl.target[0],listFromSet(idSet),indent+1,identifier,additionalData,models,regulation);
		const results2 = await executeBCRL(bcrl.value[0],listFromSet(idSet),indent+1,identifier,additionalData,models,regulation);
		for (const result of results1) {
			const otherResult = results2.find(x => x.id==result.id);
			if (bcrl.operator ==Operator.AND) {
				if (otherResult.result != ResponseResult.TRUE || result.result != ResponseResult.TRUE) result.result = ResponseResult.FALSE
			}
			if (bcrl.operator == Operator.OR) {
				if (otherResult.result ==ResponseResult.TRUE || result.result==ResponseResult.TRUE)  result.result = ResponseResult.TRUE
				else result.result = ResponseResult.FALSE
			}
			result.resultSet = result.resultSet.concat(otherResult.resultSet);
		}
		results=results1;
	} else {
		if (bcrl.operator == Operator.ADD || bcrl.operator == Operator.SUBSTRACT || bcrl.operator == Operator.DIVIDE || bcrl.operator == Operator.MULTIPLICATION) {
			console.log("[Error] Not expecting one of these operators here");
			return [];
		}
		if (Array.isArray(bcrl.target)) {
			if (bcrl.target.length > 1) {
				console.log("[Error] Multi Object Target not supported yet")
				return [];
			}
			const innerTarget = bcrl.target[0];
			if (innerTarget.operator == Operator.ADD || innerTarget.operator == Operator.SUBSTRACT || innerTarget.operator == Operator.DIVIDE || innerTarget.operator == Operator.MULTIPLICATION) {
				 const valueResponse = await getValueResultsAPI(bsddLookup(regulation,innerTarget.target.replace("terms:","")),innerTarget.target.replace("terms:",""),idSet,innerTarget.operator,innerTarget.value,innerTarget.unit,identifier,additionalData, models);
			} else {
				console.log("[Error] Unsupported Operator in  Object Target")
			}
			
		

		}
		if (Array.isArray(bcrl.value)) {
			console.log("[Error] Object Value not supported yet")
			return [];
		}
		console.log(indentedString+":-"+JSON.stringify(bcrl));//+operatorToString(bcrl.operator)+bcrl.value);
		results = await callResultsAPI(bsddLookup(regulation,bcrl.target.replace("terms:","")),bcrl.target.replace("terms:",""),idSet,bcrl.operator,bcrl.value,bcrl.unit,identifier,additionalData, models);
	}
	return results;
}

function isObject(x: any) {
	return typeof x === 'object' && !Array.isArray(x) && x !== null
}

function indentString(num:number):string {
	let str = "";
	for (let i=0; i < num;i++) str+="-";
	return str+">";
}

function mergeIDset(a : Array<IDResult> , b: Array<IDResult>) {
	for (const idResult of b) {
		const foundItem = a.find(x => x.id==idResult.id);
		if (foundItem != undefined){
			foundItem.resultSet = foundItem.resultSet.concat(idResult.resultSet);
			foundItem.result = idResult.result;
		} else a.push(idResult);
	}
	return a;
}


function listFromSet(input: Array<IDResult>) :Array<string> {
	let result :Array<string> = [];
	for (const idResult of input) {
		if (idResult.result == ResponseResult.UNKNOWN) result.push(idResult.id)
	}
	return result;
}