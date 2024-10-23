
export enum ResponseResult {
  TRUE,
  FALSE,
  UNKNOWN
}

export type IDResult  = {
	id: string,
	result: ResponseResult,
	resultSet: Array<ResultSet>
}


export type ResultSet = {
	clauseId: string,
	result: ResponseResult
}
