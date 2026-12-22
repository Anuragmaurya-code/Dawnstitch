import java.awt.*;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import java.io.File;

/** Draw the four static Android launcher previews at build time. */
class Previews {
    static Graphics2D g;
    static int white=0xfafafa,grey=0xbdbdbd,mint=0x7cd8a2,ink=0x171717;
    static void box(int x,int y,int w,int h,int r,int c){
        g.setColor(new Color(c));g.fillRoundRect(x,y,w,h,r,r);
    }
    static void label(String s,int x,int y,int size,int c){
        g.setColor(new Color(c));g.setFont(new Font("SansSerif",Font.PLAIN,size));g.drawString(s,x,y);
    }
    static void check(int x,int y,int c){
        box(x,y,34,34,13,c);
        g.setColor(new Color(ink));g.setStroke(new BasicStroke(2));
        g.drawLine(x+9,y+16,x+15,y+22);g.drawLine(x+15,y+22,x+25,y+12);
    }
    public static void main(String[] args) throws Exception{
        File out=new File(args[0],"drawable-nodpi");out.mkdirs();
        BufferedImage preview=new BufferedImage(360,640,BufferedImage.TYPE_INT_ARGB);
        g=preview.createGraphics();g.scale(2,2);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
        box(0,0,180,320,34,0x2b2c40);
        label("Tue 22",14,28,15,white);box(137,8,30,30,30,0xbdc6ff);label("+",144,31,22,ink);
        for(int i=0;i<2;i++){
            int y=48+i*151;
            if(i==1)label("Wed, 23 Dec",14,y-13,14,white);
            box(9,y,162,30,18,0xacc4ff);label("○  Morning walk",19,y+20,13,ink);
            box(9,y+34,162,30,18,0xbba6ef);label("○  Study",19,y+54,13,ink);
            box(9,y+68,162,45,18,0x99dcbd);label("○  Reading",19,y+87,13,ink);
            label("8:00 – 8:30 pm",35,y+103,11,ink);
        }
        g.dispose();ImageIO.write(preview,"png",new File(out,"schedule_preview.png"));
        String[] files={"habits","agenda","progress","history"};
        String[] heads={"All habits","Plan timeline","Habit progress","Habit card"};
        String[] names={"Read","Go for a walk","Study","Wind down"};
        int[] colors={mint,0x89baff,0xc8a3fc,0xffa982};
        for(int type=0;type<4;type++){
            int height=new int[]{148,244,148,155}[type];
            BufferedImage img=new BufferedImage(640,2*height,BufferedImage.TYPE_INT_ARGB);
            g=img.createGraphics();g.scale(2,2);g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
            box(0,0,320,height,36,ink);if(type!=1){label(heads[type],16,24,14,mint);label("Next  ›",255,24,13,grey);}
            int count=type==1?4:1;
            for(int i=0;i<count;i++){
                int c=colors[i],y=35+i*(type==1?56:108);
                if(type==1){
                    int mid=35+i*58;
                    box(32,mid-29,2,58,0,0x404048);
                    box(15,mid-18,36,36,36,i==0?mint:0x313138);
                    g.setColor(new Color(i==0?ink:c));g.setStroke(new BasicStroke(2));
                    g.drawOval(25,mid-8,16,16);g.drawLine(33,mid-5,33,mid);g.drawLine(33,mid,37,mid+2);
                    label(new String[]{"7:00 AM – 7:30 AM","8:30 AM – 9:00 AM","12:00 PM – 1:00 PM","10:00 PM – 10:30 PM"}[i],67,mid-4,11,grey);
                    label(names[i],67,mid+15,15,white);
                    if(i==0){box(67,mid+10,34,1,0,white);box(272,mid-11,22,22,22,mint);label("✓",277,mid+5,14,ink);}
                    else{g.setColor(new Color(mint));g.drawOval(272,mid-11,22,22);}
                    continue;
                }
                box(9,y,302,type==3?114:100,18,0x242427);
                label(names[i],20,y+21,15,white);
                label(type==1?new String[]{"07:00","08:30","12:00","22:00"}[i]:type==2?"Week total   84 pages":"Streak   "+(14-i*3)+" days",20,y+37,11,grey);
                if(type==2){label("−",222,y+28,21,0xf78d81);label("+ 1",262,y+28,18,mint);}
                else if(i!=1)check(263,y+6,c);else box(263,y+6,34,34,12,0x454547);
                if(type==3)for(int d=0;d<147;d++)box(65+d/7*9,y+45+d%7*9,8,8,3,(d*13%17)<11?c:0x404043);
                if(type==0||type==2)for(int d=0;d<7;d++){
                    int x=20+d*40;
                    label(new String[]{"M","Tu","W","Th","F","Sa","Su"}[d],x+9,y+60,10,grey);
                    boolean hit=(d+i)%4!=0;
                    box(x+3,y+65,26,26,12,hit?c:0x3e3e40);
                    if(hit)label(type==2?""+(10+d*2):"✓",x+8,y+83,13,ink);
                }
            }
            g.dispose();ImageIO.write(img,"png",new File(out,files[type]+".png"));
        }
    }
}
