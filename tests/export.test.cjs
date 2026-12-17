const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("detail cells retain only CSS side borders between contract lines", async () => {
    const rect = {left:0, top:0, width:800, height:20};
    const cell = {
        localName:"td", childNodes:[{nodeType:3, data:"Contratto", length:9}],
        getClientRects:()=>[rect], getBoundingClientRect:()=>rect
    };
    const style = {visibility:"visible", borderLeftWidth:"1px", borderRightWidth:"1px",
        borderTopWidth:"0px", borderBottomWidth:"0px", backgroundColor:"rgba(0, 0, 0, 0)"};
    const doc = {
        defaultView:{getComputedStyle:()=>style},
        getElementById:()=>({...cell, querySelectorAll:()=>[cell]}),
        createRange:()=>({...cell, setStart(){}, setEnd(){}})
    };
    const fills = [];
    const ctx = {scale(){},translate(){},fillText(){},fillRect(...args){fills.push(args);}};
    const context = vm.createContext({Blob, document:{createElement:()=>({
        getContext:()=>ctx, toBlob:cb=>cb(new Blob(["jpeg"]))
    })}});
    vm.runInContext(fs.readFileSync(require.resolve("../shared/invoice-pdf.js"),"utf8"),context);
    await context.invoicePdf(doc);
    assert.deepEqual(fills.slice(2),[[-0.5,0,1,20],[799.5,0,1,20]].reverse());
});

test("new mail requires opt-in and shares the manual download index", async () => {
    let receive;
    const stored = {archiveVfsEnabled:true};
    const saved = [];
    const page = {messages:[{id:1}]};
    const browser = {
        storage:{local:{get:async k=>({[k]:stored[k]}),set:async data=>Object.assign(stored,data)}},
        runtime:{onMessage:{addListener(){}}},
        messages:{
            onNewMailReceived:{addListener(fn){receive=fn;}},
            list:async()=>page,
            getAttachmentFile:async()=>new Blob(["abc"])
        },
        downloads:{
            download:async opts=>saved.push(opts.filename),
            search:async q=>q.id ? [{state:"complete",filename:"C:/Downloads/"+saved[q.id-1]}] : []
        }
    };
    const context=vm.createContext({browser, URL, crypto:require("node:crypto").webcrypto,
        InvoiceCore:{MAX_FILE_BYTES:10,extractInvoiceXml:()=>""},
        findInvoices:async(message,allow)=>allow ? [] : [{messageId:message.id,filename:"test.xml"}]
    });
    vm.runInContext(fs.readFileSync(require.resolve("../archive.js"),"utf8"),context);
    context.recipientFolder=()=>"12345678901";
    await receive({},page);
    assert.equal(saved.length,0);
    stored.autoDownloadInvoices=true;
    await receive({},page);
    assert.deepEqual(saved,["Fatture/12345678901/test.xml"]);
    const counts={state:"running",saved:0,existing:0,errors:0,messages:0};
    await context.runHistory("inbox",counts);
    assert.equal(counts.existing,1);
    assert.equal(saved.length,1);
    const options = fs.readFileSync(require.resolve("../archive-options.js"),"utf8");
    vm.runInContext(options.slice(options.indexOf("async function diskSnapshot"),options.indexOf("async function startDownload")),context);
    const renamed = Object.assign(new Blob(["abc"]),{name:"renamed.xml",webkitRelativePath:"Fatture/12345678901/renamed.xml"});
    const disk = await context.diskSnapshot([renamed]);
    const manual = () => ({state:"running",saved:0,existing:0,errors:0,messages:0});
    const present = manual();
    await context.runHistory("inbox",present,new Set(disk));
    assert.equal(present.existing,1);
    assert.equal(saved.length,1);
    const missing = manual();
    await context.runHistory("inbox",missing,new Set());
    assert.equal(missing.saved,1);
    assert.equal(saved.length,2);
    await assert.rejects(context.diskSnapshot([]),/empty/);
    await assert.rejects(context.diskSnapshot([{webkitRelativePath:"Other/test.xml"}]),/folder/);
    assert.equal(counts.errors,0);
});

test("manual download processes every mail page, skips duplicates and counts interruptions", async () => {
    const downloads = [];
    const stored = {};
    const browser = {
        storage:{local:{get:async k=>({[k]:stored[k]}),set:async data=>Object.assign(stored,data)}},
        messages:{
            onNewMailReceived:{addListener(){}},
            list:async()=>({messages:[1,2],id:"next"}),
            continueList:async()=>({messages:[3,4]}),
            getAttachmentFile:async id=>new Blob([id===2 ? "1" : String(id)])
        },
        downloads:{
            download:async opts=>downloads.push(opts),
            search:async({id})=>id === undefined ? [] : [id===3 ? {state:"interrupted"} : {state:"complete",filename:"path"+id}]
        },
        runtime:{onMessage:{addListener(){}}}
    };
    const context=vm.createContext({browser, URL, crypto:require("node:crypto").webcrypto,
        InvoiceCore:{MAX_FILE_BYTES:10,extractInvoiceXml:()=>""},
        findInvoices:async(id,allow)=>{assert.equal(allow,false);return [{messageId:id,filename:"test.xml.p7m"}];}
    });
    const code=fs.readFileSync(require.resolve("../archive.js"),"utf8");
    vm.runInContext(code.slice(code.indexOf("async function downloadOriginal")),context);
    context.recipientFolder=()=>"12345678901";
    const counts={downloads:true,state:"running",saved:0,existing:0,errors:0,messages:0};
    await context.runHistory("inbox",counts);
    assert.deepEqual(counts,{downloads:true,state:"done",saved:2,existing:1,errors:1,messages:4,lastId:2,lastPath:"path2"});
    assert.equal(downloads.length,3);
    for(const entry of downloads){
        assert.equal(entry.filename,"Fatture/12345678901/test.xml.p7m");
        assert.equal(entry.conflictAction,"uniquify");
        assert.equal(entry.saveAs,false);
    }
    const second={downloads:true,state:"running",saved:0,existing:0,errors:0,messages:0};
    await context.runHistory("inbox",second);
    assert.equal(second.saved,1); // only the previously interrupted download
    assert.equal(second.existing,3);
    assert.equal(downloads.length,4);
    const third={downloads:true,state:"running",saved:0,existing:0,errors:0,messages:0};
    await context.runHistory("inbox",third);
    assert.equal(third.saved,0);
    assert.equal(third.existing,4);
    assert.equal(downloads.length,4);
});

test("migrate 1.3.4, survive restart and restore a missing original without overwriting a namesake", async () => {
    const stored = {};
    const relative = "Fatture/12345678901/IT_A.xml.p7m";
    const filename = "C:\\Downloads\\" + relative.replaceAll("/", "\\");
    const old = {filename, byExtensionId:"viewer", fileSize:3, exists:true, state:"complete"};
    const writes = [];
    const browser = {
        storage:{local:{get:async k=>({[k]:stored[k]}),set:async data=>Object.assign(stored,data)}},
        runtime:{id:"viewer",onMessage:{addListener(){}}},
        messages:{onNewMailReceived:{addListener(){}}},
        downloads:{
            search:async q=>{
                if (q.id) return [{filename:writes[q.id-1],exists:true,state:"complete"}];
                assert.match(filename,new RegExp(q.filenameRegex));
                assert.match("/home/me/Downloads/"+relative,new RegExp(q.filenameRegex));
                return [old];
            },
            download:async()=>writes.push(old.exists ? filename+"-2" : filename)
        }
    };
    const code=fs.readFileSync(require.resolve("../archive.js"),"utf8");
    async function scan(body, name=relative) {
        const context=vm.createContext({browser, URL, crypto:require("node:crypto").webcrypto});
        vm.runInContext(code.slice(code.indexOf("async function downloadOriginal")),context);
        const batch={counts:{},seen:new Set(),...await context.invoiceDownloads()};
        return context.saveOriginalOnce(new Blob([body]),Buffer.from(body),name,async()=>true,batch);
    }
    assert.equal(await scan("abc"),false);
    assert.equal(await scan("abc","Fatture/12345678901/renamed.xml.p7m"),false);
    assert.equal(writes.length,0);
    assert.equal(await scan("def"),true);
    assert.equal(await scan("def"),false);
    old.exists=false;
    assert.equal(await scan("abc"),true);
    assert.equal(writes.length,2);
});

test("custom folder checks real files, restores deleted originals and protects namesakes", async () => {
    const files = new Map();
    const folders = new Set();
    const destination = {path:"/Invoices",storageRef:{providerId:"local",storageId:"demo"}};
    const stored = {invoiceDestination:destination,autoDownloadInvoices:true};
    let receive;
    const browser = {
        storage:{local:{get:async k=>({[k]:stored[k]}), set:async data=>Object.assign(stored,data)}},
        runtime:{onMessage:{addListener(){}}},
        messages:{
            onNewMailReceived:{addListener(fn){receive=fn;}},
            list:async()=>({messages:[1]}),
            getAttachmentFile:async()=>new Blob(["abc"])
        }
    };
    const context=vm.createContext({browser,InvoiceCore:{MAX_FILE_BYTES:10,extractInvoiceXml:()=>""},
        findInvoices:async()=>[{messageId:1,filename:"test.xml"}]});
    vm.runInContext(fs.readFileSync(require.resolve("../archive.js"),"utf8"),context);
    context.recipientFolder=()=>"12345678901";
    const dir="/Invoices/12345678901";
    const client={
        list:async entry=>entry.path===destination.path ?
            [...folders].map(name=>({name,kind:"directory"})) :
            [...files].map(([name,file])=>({name,kind:"file",size:file.size})),
        addFolder:async entry=>{assert.equal(entry.path,dir);folders.add("12345678901");},
        readFile:async entry=>files.get(entry.path.split("/").pop()),
        writeFile:async(entry,file,opts)=>{
            assert.equal(opts.overwrite,false);
            assert.equal(entry.storageRef,destination.storageRef);
            const name=entry.path.split("/").pop();
            assert.ok(!files.has(name));
            files.set(name,file);
        }
    };
    context.archiveClient=async()=>client;
    const run=async()=>{
        const counts={state:"running",saved:0,existing:0,errors:0,messages:0};
        await context.runHistory("inbox",counts,null);
        return [counts.saved,counts.existing,counts.errors];
    };
    assert.deepEqual(await run(),[1,0,0]);
    assert.deepEqual(await run(),[0,1,0]);
    files.set("renamed.xml",files.get("test.xml"));
    files.delete("test.xml");
    assert.deepEqual(await run(),[0,1,0]);
    files.clear();
    await receive({},{messages:[1]});
    assert.equal(files.size,1);
    files.set("test.xml",new Blob(["xyz"]));
    assert.deepEqual(await run(),[1,0,0]);
    assert.equal(await files.get("test.xml").text(),"xyz");
    assert.equal(await files.get("test_1.xml").text(),"abc");
    client.list=async()=>{throw new Error("offline");};
    assert.deepEqual(await run(),[0,0,1]);
});

test("picker refocuses one window, restores minimized state and releases on cancel", async () => {
    let finish, opens=0, writes=0, minimized=false;
    const calls=[];
    const browser={
        windows:{
            get:async()=>({state:minimized?"minimized":"normal"}),
            update:async(id,opts)=>calls.push([id,opts.focused,opts.state])
        },
        runtime:{onMessage:{addListener(){}}},
        messages:{onNewMailReceived:{addListener(){}}},
        storage:{local:{set:async()=>{writes++;}}}
    };
    const context=vm.createContext({browser});
    vm.runInContext(fs.readFileSync(require.resolve("../archive.js"),"utf8"),context);
    context.archiveClient=async()=>({showDirectoryPicker:({onOpen})=>{
        opens++;
        onOpen(78);
        return new Promise(resolve=>{finish=resolve;});
    }});
    const first=context.chooseDestination();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(calls,[[78,true,undefined]]);
    minimized=true;
    const second=context.chooseDestination();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(opens,1);
    assert.deepEqual(calls[1],[78,true,"normal"]);
    finish(null);
    assert.equal(await first,null);
    assert.equal(await second,null);
    assert.equal(writes,0);
    assert.equal(await context.focusPicker(),false);
});
