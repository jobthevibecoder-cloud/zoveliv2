import Link from "next/link";
import {redirect} from "next/navigation";
import {connection} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {addFoodCollectionItemAction,removeFoodCollectionItemAction,saveFoodCollectionAction} from "@/app/actions";
export const instant = false;
type Collection={id:string;slug:string;title:string;description:string|null;status:string;sort_order:number};
type Eligible={listing_id:string;slug:string;title:string;city:string|null};
type CollectionItem={collection_id:string;listing_id:string;sort_order:number;listing:{slug:string;title:string;city:string|null}|{slug:string;title:string;city:string|null}[]|null};
export default async function AdminFoodCollectionsPage(){
 await connection();
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/sign-in");
 const {data:role}=await supabase.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
 if(!role)redirect("/member");
 const [{data:collections,error:collectionError},{data:eligible,error:eligibleError},{data:items,error:itemError}]=await Promise.all([
  supabase.from("food_collections").select("id,slug,title,description,status,sort_order").order("sort_order").order("title"),
  supabase.rpc("list_eligible_food_listings"),
  supabase.from("food_collection_items").select("collection_id,listing_id,sort_order,listing:listings(slug,title,city)").order("sort_order")
 ]);
 if(collectionError||eligibleError||itemError)throw new Error("Could not load food collection administration.");
 const rows=(collections||[]) as Collection[],places=(eligible||[]) as Eligible[],collectionItems=(items||[]) as CollectionItem[];
 const itemsByCollection=new Map<string,CollectionItem[]>();
 for(const item of collectionItems){const current=itemsByCollection.get(item.collection_id)||[];current.push(item);itemsByCollection.set(item.collection_id,current);}
 return <main className="member-page admin-page">
  <p><Link href="/admin/listings" className="text-button">← Listing moderation</Link></p>
  <div className="member-heading"><div><p className="eyebrow">Editorial discovery</p><h1>Food collections.</h1><p className="muted">Curate themed groups of genuinely verified food places. Only eligible, published, non-demo listings can be added to public collections.</p></div></div>
  <section className="member-section">
   <h2>Create a collection</h2>
   <form action={saveFoodCollectionAction} className="form-stack collection-editor">
    <label>Collection title<input name="title" minLength={3} maxLength={100} required placeholder="e.g. Nairobi's street-food favourites"/></label>
    <label>URL slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="nairobis-street-food-favourites"/></label>
    <label>Description<textarea name="description" maxLength={500} rows={3} placeholder="What makes this collection useful to travellers?"/></label>
    <input type="hidden" name="status" value="draft"/><input type="hidden" name="sortOrder" value="0"/>
    <button className="button button-primary" type="submit">Create draft collection</button>
   </form>
  </section>
  <section className="member-section">
   <div className="section-heading"><div><h2>Existing collections</h2><p className="muted">{rows.length} collections · {places.length} currently eligible real food places</p></div></div>
   {rows.length?rows.map(collection=>{
    const members=itemsByCollection.get(collection.id)||[];
    return <article className="collection-admin-card" key={collection.id}>
     <div className="collection-admin-heading"><div><p className="eyebrow">{collection.status} · {members.length} curated places</p><h3>{collection.title}</h3><p className="muted">/food-collections/{collection.slug}</p></div></div>
     <form action={saveFoodCollectionAction} className="form-stack collection-editor">
      <input type="hidden" name="collectionId" value={collection.id}/>
      <div className="form-two-column"><label>Title<input name="title" defaultValue={collection.title} required maxLength={100}/></label><label>URL slug<input name="slug" defaultValue={collection.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*"/></label></div>
      <label>Description<textarea name="description" defaultValue={collection.description||""} rows={2} maxLength={500}/></label>
      <div className="form-two-column"><label>Status<select name="status" defaultValue={collection.status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><label>Display order<input name="sortOrder" type="number" min={0} max={10000} defaultValue={collection.sort_order}/></label></div>
      <button className="button button-outline" type="submit">Save collection</button>
     </form>
     <div className="collection-members"><h4>Included places</h4>
      {members.length?<ul>{members.map(item=>{const place=Array.isArray(item.listing)?item.listing[0]:item.listing;return <li key={item.listing_id}><span>{place?.title||"Listing"}{place?.city?" · "+place.city:""}</span><form action={removeFoodCollectionItemAction}><input type="hidden" name="collectionId" value={collection.id}/><input type="hidden" name="listingId" value={item.listing_id}/><button className="text-button" type="submit">Remove</button></form></li>;})}</ul>:<p className="muted">No eligible places have been added yet.</p>}
     </div>
     {places.length?<form action={addFoodCollectionItemAction} className="planner-add-stop collection-add">
      <input type="hidden" name="collectionId" value={collection.id}/>
      <label className="sr-only" htmlFor={"place-"+collection.id}>Add a verified food place</label>
      <select id={"place-"+collection.id} name="listingId" required defaultValue=""><option value="" disabled>Choose a currently eligible place</option>{places.map(place=><option value={place.listing_id} key={place.listing_id}>{place.title}{place.city?" · "+place.city:""}</option>)}</select>
      <label>Order<input name="sortOrder" type="number" min={0} max={10000} defaultValue={members.length}/></label>
      <button className="button button-outline" type="submit">Add place</button>
     </form>:<p className="notice notice-warning">No real eligible food places are available yet. Complete provider and food-detail verification first.</p>}
    </article>;
   }):<div className="mini-empty">No collections yet. Create a draft above, then add verified places.</div>}
  </section>
 </main>;
}
