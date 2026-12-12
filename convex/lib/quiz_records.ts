import type { MutationCtx, Id, Doc } from './functions';
import { forStore, resolveAddress, storedPurchase, publishPurchase } from './landing_records';
import { fail } from './validation';
import { assertQuiz } from '../../shared/quiz.js';
import { isStoreLanguage } from '../../shared/languages.js';
// Remember the units of legacy prices once, without rewriting publications or sessions.
export function preserveQuizCurrency(store: Doc<'stores'>, next: string) {
  return !store.legacyQuizCurrency && store.currency.toUpperCase() !== next.toUpperCase()
    ? { legacyQuizCurrency: store.currency.toUpperCase() } : {};
}

// Tag only amounts without an explicit currency. New editor entries set it on input.
// This also protects an already open quiz when the live store view changes currency.
export function quizWithCurrency(quiz: any, currency: string) {
  if (!quiz) return quiz;
  const tag = (value: any) => value.compareAtPrice != null && !value.compareAtCurrency
    ? { ...value, compareAtCurrency: currency.toUpperCase() } : value;
  const page = (value: any) => value.blocks
    ? { ...tag(value), blocks: value.blocks.map((block: any) => block.type === 'offer' ? tag(block) : block) }
    : tag(value);
  return { ...quiz, steps: quiz.steps.map(page), results: quiz.results.map(page) };
}

export function storedQuiz(quiz: any, store: Doc<'stores'>) {
  return quizWithCurrency(quiz, store.legacyQuizCurrency ?? store.currency);
}

// assertQuiz throws a plain Error; ConvexError keeps its message visible in the panel.
const checkedQuiz=(value:unknown,publishing=false)=>{try{return assertQuiz(value,publishing);}catch(e){fail(e instanceof Error?e.message:'Quiz inválido.');}};
export async function saveQuizDraft(ctx:MutationCtx,storeId:Id<'stores'>,address:string|undefined,value:unknown){
 const store=await ctx.db.get(storeId);if(!store)fail('Tienda no disponible.');
 const quiz=quizWithCurrency(checkedQuiz(value),store.currency);const subdomain=await resolveAddress(ctx,storeId,address);
 const landing=await forStore(ctx,storeId,'quiz');
 if(landing){await ctx.db.patch(landing._id,{quizDraft:quiz});return landing._id;}
 return ctx.db.insert('landings',{storeId,subdomain,template:'quiz',draft:await storedPurchase(ctx,store,true),quizDraft:quiz});
}
export async function publishQuiz(ctx:MutationCtx,storeId:Id<'stores'>){
 const landing=await forStore(ctx,storeId,'quiz');if(!landing?.quizDraft)fail('Guardá el quiz antes de publicar.');
 const store=(await ctx.db.get(storeId))!;
 const content=storedQuiz(checkedQuiz(landing.quizDraft,true),store);
 const publicationId=await ctx.db.insert('quizPublications',{storeId,landingId:landing._id,content});
 await ctx.db.patch(landing._id,{publicationId,publishedAt:Date.now()});
 // Without a published landing the quiz is what sells: its publication carries the checkout texts too.
 // With one, those texts keep going live when the landing is published.
 if(!store.purchasePublished || !(await forStore(ctx,storeId))?.published)await publishPurchase(ctx,store);
 // One store, one language: a quiz translated to another language takes the store with it when published.
 const language=content.identity?.language;
 if(isStoreLanguage(language)&&language!==store.language)await ctx.db.patch(storeId,{language,draftLanguage:undefined});
 return publicationId;
}
