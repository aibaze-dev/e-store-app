import type { MutationCtx, Id } from './functions';
import { forStore, resolveAddress, purchaseContent, publishPurchase } from './landing_records';
import { fail } from './validation';
import { assertQuiz } from '../../shared/quiz.js';
import { isStoreLanguage } from '../../shared/languages.js';
// assertQuiz throws a plain Error; ConvexError keeps its message visible in the panel.
const checkedQuiz=(value:unknown,publishing=false)=>{try{return assertQuiz(value,publishing);}catch(e){fail(e instanceof Error?e.message:'Quiz inválido.');}};
export async function saveQuizDraft(ctx:MutationCtx,storeId:Id<'stores'>,address:string|undefined,value:unknown){
 const store=await ctx.db.get(storeId);if(!store)fail('Tienda no disponible.');
 const quiz=checkedQuiz(value);const subdomain=await resolveAddress(ctx,storeId,address);
 const landing=await forStore(ctx,storeId,'quiz');
 if(landing){await ctx.db.patch(landing._id,{quizDraft:quiz});return landing._id;}
 return ctx.db.insert('landings',{storeId,subdomain,template:'quiz',draft:await purchaseContent(ctx,store,true),quizDraft:quiz});
}
export async function publishQuiz(ctx:MutationCtx,storeId:Id<'stores'>){
 const landing=await forStore(ctx,storeId,'quiz');if(!landing?.quizDraft)fail('Guardá el quiz antes de publicar.');
 const content=checkedQuiz(landing.quizDraft,true);
 const publicationId=await ctx.db.insert('quizPublications',{storeId,landingId:landing._id,content});
 await ctx.db.patch(landing._id,{publicationId,publishedAt:Date.now()});
 const store=(await ctx.db.get(storeId))!;
 // Without a published landing the quiz is what sells: its publication carries the checkout texts too.
 // With one, those texts keep going live when the landing is published.
 if(!store.purchasePublished || !(await forStore(ctx,storeId))?.published)await publishPurchase(ctx,store);
 // One store, one language: a quiz translated to another language takes the store with it when published.
 const language=content.identity?.language;
 if(isStoreLanguage(language)&&language!==store.language)await ctx.db.patch(storeId,{language,draftLanguage:undefined});
 return publicationId;
}
