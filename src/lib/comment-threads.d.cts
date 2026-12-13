export declare function threadComments<C extends {id:number;parentId?:number|null}>(comments:C[]):Array<C&{isReply:boolean}>;
