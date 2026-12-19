import {test} from 'node:test'
import assert from 'node:assert/strict'
import handler from './frontend/api/index.js'
async function request(path,method='GET', body={}) {
 let result
 const res={ setHeader(){},status(code){assert.ok(code===200||code===201);return this},json(data){result=JSON.parse(JSON.stringify(data))} }
 await handler({method,headers:{},url:'/api/v1/organizations/demo/'+path,body},res)
 return result
}
test('Demo projects expose progress and scoped future milestones',async()=>{
 const {items}=await request('dashboard?limit=10')
 assert.ok(items.length>=3)
 for(const p of items) {
   assert.equal(Math.round(100*p.summary.done/p.summary.total),p.progress)
   const m=await request('projects/'+p.id+'/milestones?status=OPEN')
   assert.equal(m.items.length,1)
   assert.equal(m.items[0].project_id,p.id)
   assert.ok(m.items[0].title && Date.parse(m.items[0].due_at)>Date.now())
 }
 assert.equal((await request('projects/unknown/milestones')).items.length,0)
})
test('Demo activity and completed tasks',async()=>{
 const {items}=await request('notifications')
 assert.ok(items.length && items.every(n=>n.summary && Date.parse(n.occurred_at)<=Date.now()))
 const tasks=(await request('my-tasks')).items
 assert.ok(tasks.some(t=>t.status==='DONE' && !t.due_at))
 assert.ok(tasks.every(t=>t.status==='DONE'||Date.parse(t.due_at)>Date.now()))
})
test('Task creation updates project counts',async()=>{
 const p=(await request('projects')).items[0]
 await request('tasks','POST',{project_id:p.id,title:'Test'})
 assert.equal((await request('projects')).items[0].summary.total,p.summary.total+1)
})
